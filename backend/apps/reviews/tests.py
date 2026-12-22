from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.properties.models import Location, Property

User = get_user_model()


class ReviewTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@rev.com", username="owner_r", role=User.Role.OWNER, password="Password123!"
        )
        self.user1 = User.objects.create_user(email="u1@rev.com", username="u1_r", password="Password123!")
        self.user2 = User.objects.create_user(email="u2@rev.com", username="u2_r", password="Password123!")
        loc = Location.objects.create(city="Одеса", country="Україна")
        self.prop = Property.objects.create(
            owner=self.owner,
            location=loc,
            title="Sea Studio",
            description="Near beach",
            address="Аркадія, 1",
            price_per_night=Decimal("2000.00"),
        )

    def test_create_review_recalculates_rating_and_prevents_duplicate(self):
        from datetime import date, timedelta

        self.client.force_authenticate(user=self.user1)
        self.assertEqual(
            self.client.post(
                f"/api/properties/{self.prop.pk}/reviews/", {"rating": 9, "comment": "test"}
            ).status_code,
            400,
        )
        for guest in (self.user1, self.user2):
            self.prop.bookings.create(
                user=guest,
                status="COMPLETED",
                check_in=date.today() - timedelta(days=5),
                check_out=date.today() - timedelta(days=3),
                nights_count=2,
                total_price=3000,
            )
        res1 = self.client.post(
            f"/api/properties/{self.prop.id}/reviews/",
            {"rating": 10, "comment": "Неймовірний 3D тур!"},
            format="json",
        )
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)

        # Повторний відгук від того ж користувача заборонено
        res_dup = self.client.post(
            f"/api/properties/{self.prop.id}/reviews/",
            {"rating": 9, "comment": "Ще раз"},
            format="json",
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Другий користувач залишає оцінку 8 -> середнє 9.00
        self.client.force_authenticate(user=self.user2)
        res2 = self.client.post(
            f"/api/properties/{self.prop.id}/reviews/",
            {"rating": 8, "comment": "Гарний сервіс"},
            format="json",
        )
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)

        self.prop.refresh_from_db()
        self.assertEqual(self.prop.reviews_count, 2)
        self.assertEqual(self.prop.rating_avg, Decimal("9.00"))

        res_list = self.client.get(f"/api/properties/{self.prop.id}/reviews/")
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 2)
