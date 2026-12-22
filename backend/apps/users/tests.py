from unittest.mock import patch
from django.test import override_settings
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class UsersAuthTests(APITestCase):
    def test_health_check_ok(self):
        response = self.client.get(reverse("api-health"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(response.data["database"], "connected")

    def test_register_login_and_profile(self):
        register_payload = {
            "email": "newguest@test.com",
            "first_name": "Іван",
            "last_name": "Франко",
            "phone": "+380671234567",
            "role": "USER",
            "password": "StrongPassword123!",
            "password_confirm": "StrongPassword123!",
        }
        res_reg = self.client.post(reverse("auth-register"), register_payload, format="json")
        self.assertEqual(res_reg.status_code, status.HTTP_201_CREATED)

        # Самостійна реєстрація ADMIN заборонена
        bad_admin = dict(register_payload, email="hacker@test.com", role="ADMIN")
        res_admin_reg = self.client.post(reverse("auth-register"), bad_admin, format="json")
        self.assertEqual(res_admin_reg.status_code, status.HTTP_400_BAD_REQUEST)

        # Логін JWT
        res_login = self.client.post(
            reverse("auth-token"),
            {"email": "newguest@test.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(res_login.status_code, status.HTTP_200_OK)
        self.assertIn("access", res_login.data)
        self.assertEqual(res_login.data["user"]["email"], "newguest@test.com")

        # Профіль GET та PATCH
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res_login.data['access']}")
        res_profile = self.client.get(reverse("user-profile"))
        self.assertEqual(res_profile.status_code, status.HTTP_200_OK)
        self.assertEqual(res_profile.data["first_name"], "Іван")

        res_patch = self.client.patch(reverse("user-profile"), {"first_name": "Олег"}, format="json")
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data["first_name"], "Олег")

    def test_admin_stats_requires_admin_role(self):
        user = User.objects.create_user(
            email="regular@test.com", username="regular", password="Password123!", role=User.Role.USER
        )
        admin = User.objects.create_user(
            email="admin@test.com", username="admin", password="Password123!", role=User.Role.ADMIN
        )

        self.client.force_authenticate(user=user)
        res_forbidden = self.client.get(reverse("admin-stats"))
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=admin)
        res_ok = self.client.get(reverse("admin-stats"))
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertIn("users_count", res_ok.data)

    @override_settings(GOOGLE_CLIENT_ID="local-test-client")
    @patch("apps.users.views.id_token.verify_oauth2_token")
    def test_google_identity(self, verify):
        url = "/api/auth/google/"
        identity = {"sub": "123", "email": "guest@example.test", "email_verified": False}
        verify.return_value = identity
        payload = {"id_token": "test"}
        self.assertEqual(self.client.post(url, payload).status_code, 400)
        self.assertEqual(verify.call_args.args[-1], "local-test-client")
        identity["email_verified"] = True
        for _ in range(2):
            result = self.client.post(url, payload)
            self.assertEqual(result.status_code, 200)
            self.assertIn("access", result.data)
        self.assertEqual(User.objects.filter(google_sub="123").count(), 1)
        identity["sub"] = "456"
        self.assertEqual(self.client.post(url, payload).status_code, 409)
