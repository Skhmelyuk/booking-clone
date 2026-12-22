from datetime import timedelta
import stripe
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, serializers
from rest_framework.response import Response
from .models import Booking
from .serializers import IntentSerializer
from .services import reserve, notify


class CreateIntent(generics.GenericAPIView):
    serializer_class = IntentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if (
            settings.PAYMENT_PROVIDER != "stripe"
            or not settings.STRIPE_SECRET_KEY.startswith("sk_test_")
            or not settings.STRIPE_WEBHOOK_SECRET
        ):
            return Response({"detail": "Stripe test mode not configured"}, status=503)
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        booking = reserve(request.user, data.validated_data, pending=True)
        try:
            intent = stripe.PaymentIntent.create(
                amount=int(booking.total_price * 100),
                currency="uah",
                payment_method_types=["card"],
                metadata={"booking_id": str(booking.id)},
                api_key=settings.STRIPE_SECRET_KEY,
                idempotency_key=str(booking.id),
            )
        except stripe.StripeError:
            booking.status = "CANCELLED"
            booking.payment_status = "FAILED"
            booking.save(update_fields=["status", "payment_status"])
            return Response({"detail": "Stripe unavailable"}, status=502)
        booking.payment_intent_id = intent.id
        booking.save(update_fields=["payment_intent_id"])
        return Response({"booking_id": booking.id, "client_secret": intent.client_secret}, status=201)


class WebhookPayload(serializers.Serializer):
    type = serializers.CharField()
    data = serializers.DictField()


class StripeWebhook(generics.GenericAPIView):
    serializer_class = WebhookPayload
    authentication_classes = []
    throttle_classes = []

    @transaction.atomic
    def post(self, request):
        if settings.PAYMENT_PROVIDER != "stripe" or not settings.STRIPE_WEBHOOK_SECRET:
            return Response(status=503)
        try:
            event = stripe.Webhook.construct_event(
                request.body, request.headers.get("Stripe-Signature", ""), settings.STRIPE_WEBHOOK_SECRET
            )
        except (ValueError, stripe.SignatureVerificationError):
            return Response(status=400)
        if event.livemode or event.type not in (
            "payment_intent.succeeded",
            "payment_intent.payment_failed",
            "payment_intent.canceled",
        ):
            return Response(status=200)
        intent = event.data.object
        booking = Booking.objects.select_for_update().filter(payment_intent_id=intent.id).first()
        if not booking or booking.status != "PENDING":
            return Response(status=200)
        if event.type == "payment_intent.succeeded":
            if intent.currency != "uah" or intent.amount_received != int(booking.total_price * 100):
                return Response(status=400)
            if booking.created_at + timedelta(minutes=15) <= timezone.now():
                booking.status, booking.payment_status = "CANCELLED", "EXPIRED"
            else:
                booking.status, booking.payment_status = "CONFIRMED", "PAID_SANDBOX"
        else:
            booking.status, booking.payment_status = "CANCELLED", "FAILED"
        booking.save(update_fields=["status", "payment_status"])
        notify(booking)
        return Response(status=200)
