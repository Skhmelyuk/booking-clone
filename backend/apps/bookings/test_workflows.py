from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier
from unittest import skipUnless
from unittest.mock import patch
import json, time, hmac, hashlib
from types import SimpleNamespace

from django.conf import settings
from django.db import connection, connections
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase, APITransactionTestCase

from apps.properties.models import Location, Property
from apps.users.models import User
from apps.messaging.models import Notification
from .models import Booking
from .services import sweep


def setup_data(test):
    test.guest, test.other, test.owner = [
        User.objects.create_user(
            username=n, email=n + "@example.org", role="OWNER" if n == "host" else "USER"
        )
        for n in ["guest", "other", "host"]
    ]
    test.home = Property.objects.create(
        owner=test.owner,
        location=Location.objects.create(city="Kyiv", latitude=50, longitude=30),
        title="River",
        price_per_night=1800,
        cleaning_fee=200,
        max_guests=4,
    )
    test.data = {
        "property_id": str(test.home.pk),
        "check_in": str(date.today() + timedelta(days=3)),
        "check_out": str(date.today() + timedelta(days=6)),
        "guests_count": 3,
        "payment_card": dict(card_holder="Test", card_number="4111222233334444", cvv="123", exp_date="12/45"),
    }


@skipUnless(connection.vendor == "postgresql", "Row locking requires PostgreSQL")
class ConcurrentBooking(APITransactionTestCase):
    def test_one_booking_two_clients(self):
        setup_data(self)
        gate = Barrier(2, timeout=10)

        def book(user):
            try:
                client = APIClient()
                client.force_authenticate(user)
                gate.wait()
                return client.post("/api/bookings/", self.data, format="json").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(book, [self.guest, self.other])), [201, 400])
        self.assertEqual(Booking.objects.filter(status="CONFIRMED").count(), 1)
        self.assertEqual(Notification.objects.count(), 2)


class Workflows(APITestCase):
    def setUp(self):
        setup_data(self)
        self.client.force_authenticate(self.guest)

    def test_invalid_guests_defaults_and_price(self):
        for payload in [dict(self.data, guests_count=0), dict(self.data, expected_total="25.50")]:
            self.assertEqual(self.client.post("/api/bookings/", payload, format="json").status_code, 400)
        self.data.pop("guests_count")
        result = self.client.post("/api/bookings/", self.data, format="json")
        self.assertEqual(result.status_code, 201)
        self.assertEqual(result.data["guests_count"], 1)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(f"/api/owner/properties/{self.home.id}/").status_code, 409)

    def test_owner_calendar_and_bounds(self):
        url = f"/api/owner/properties/{self.home.id}/closures/"
        self.client.force_authenticate(self.owner)
        dates = {k: self.data[k] for k in ["check_in", "check_out"]}
        period = self.client.post(url, dates)
        self.assertEqual(period.status_code, 201)
        self.assertEqual(self.client.get("/api/properties/", dates).data["count"], 0)
        self.client.force_authenticate(self.guest)
        self.assertEqual(self.client.post("/api/bookings/", self.data, format="json").status_code, 400)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(url + str(period.data["id"]) + "/").status_code, 204)
        self.assertEqual(
            self.client.get("/api/properties/", dict(dates, lat_min=49, lng_max=31)).data["count"], 1
        )
        self.assertEqual(self.client.get("/api/properties/?lat_min=51").data["count"], 0)

    def test_private_chat(self):
        with self.captureOnCommitCallbacks(execute=True):
            chat = self.client.post(
                "/api/conversations/", dict(property_id=str(self.home.pk), initial_message="Hi")
            )
        self.assertEqual(chat.status_code, 201)
        self.assertTrue(Notification.objects.filter(user=self.owner).exists())
        url = "/api/conversations/" + str(chat.data["id"]) + "/"
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(url + "messages/").status_code, 404)
        self.assertEqual(self.client.post(url + "messages/", {"text": "not involved"}).status_code, 404)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get("/api/conversations/").data[0]["unread"], 1)
        self.assertEqual(self.client.patch(url + "read/").status_code, 204)
        self.assertEqual(self.client.get("/api/conversations/").data[0]["unread"], 0)

    def test_review_after_completed_stay(self):
        booking = self.home.bookings.create(
            user=self.guest,
            check_in=date.today() - timedelta(days=3),
            check_out=date.today() - timedelta(days=1),
            nights_count=2,
            total_price=3800,
        )
        self.assertEqual(sweep(), (1, 0))
        url = f"/api/properties/{self.home.pk}/reviews/"
        result = self.client.post(url, dict(rating=9, comment="Nice"))
        self.assertTrue(result.data["is_verified_stay"])
        self.assertEqual(str(result.data["booking"]), str(booking.id))
        path = "/api/reviews/" + str(result.data["id"]) + "/reply/"
        self.assertEqual(self.client.patch(path, dict(owner_reply="Hello")).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(path, dict(owner_reply="Hello")).status_code, 200)
        self.client.force_authenticate(None)
        self.assertNotIn("email", self.client.get(url).data[0]["user"])
        self.assertNotIn("phone", self.client.get(f"/api/properties/{self.home.id}/").data["owner"])

    def test_moderation_hides_from_booking(self):
        self.home.moderation_status = "PENDING_REVIEW"
        self.home.save()
        self.assertEqual(self.client.get("/api/properties/").data["count"], 0)
        self.assertEqual(self.client.post("/api/bookings/", self.data, format="json").status_code, 400)
        path = f"/api/admin/properties/{self.home.id}/moderate/"
        data = {"moderation_status": "APPROVED"}
        self.assertEqual(self.client.post(path, data).status_code, 403)
        self.other.is_staff = True
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.post(path, data).status_code, 200)
        self.assertEqual(self.client.get("/api/properties/").data["count"], 1)

    def event(self, event="payment_intent.succeeded", amount=560000):
        body = json.dumps(
            dict(
                id="evt_test",
                object="event",
                livemode=False,
                type=event,
                data=dict(
                    object=dict(object="payment_intent", id="pi_test", amount_received=amount, currency="uah")
                ),
            )
        )
        timestamp = int(time.time())
        signature = hmac.new(
            settings.STRIPE_WEBHOOK_SECRET.encode(), f"{timestamp}.{body}".encode(), hashlib.sha256
        ).hexdigest()
        return self.client.post(
            "/api/payments/webhook/",
            body,
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=f"t={timestamp},v1={signature}",
        )

    @override_settings(
        PAYMENT_PROVIDER="stripe", STRIPE_SECRET_KEY="sk_test_fake", STRIPE_WEBHOOK_SECRET="whsec_fake"
    )
    @patch("stripe.PaymentIntent.create", return_value=SimpleNamespace(id="pi_test", client_secret="test"))
    def test_signed_webhook_idempotency(self, create):
        resp = self.client.post("/api/payments/create-intent/", self.data, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Booking.objects.get().status, "PENDING")
        self.assertEqual(self.client.post("/api/payments/webhook/", {}, format="json").status_code, 400)
        self.assertEqual(self.event(amount=1).status_code, 400)
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.event().status_code, 200)
            self.assertEqual(self.event().status_code, 200)
            self.assertEqual(self.event("payment_intent.payment_failed").status_code, 200)
        self.assertEqual(Booking.objects.get().payment_status, "PAID_SANDBOX")
        self.assertEqual(Notification.objects.count(), 2)

    @override_settings(PAYMENT_PROVIDER="stripe", STRIPE_WEBHOOK_SECRET="whsec_fake")
    def test_declined_intent_releases_dates(self):
        self.home.bookings.create(
            user=self.guest,
            payment_intent_id="pi_test",
            status="PENDING",
            check_in=self.data["check_in"],
            check_out=self.data["check_out"],
            nights_count=3,
            total_price=5600,
        )
        self.assertEqual(self.event("payment_intent.payment_failed").status_code, 200)
        self.assertEqual(self.event().status_code, 200)
        booking = Booking.objects.get()
        self.assertEqual((booking.status, booking.payment_status), ("CANCELLED", "FAILED"))
        self.assertEqual(
            self.client.get("/api/properties/", {k: self.data[k] for k in ["check_in", "check_out"]}).data[
                "count"
            ],
            1,
        )

    def test_expiration(self):
        self.home.bookings.create(
            user=self.guest,
            status="PENDING",
            check_in=self.data["check_in"],
            check_out=self.data["check_out"],
            nights_count=3,
            total_price=5600,
        )
        Booking.objects.update(created_at=timezone.now() - timedelta(minutes=16))
        self.assertEqual(sweep(), (0, 1))
        self.assertEqual(self.client.post("/api/bookings/", self.data, format="json").status_code, 201)
