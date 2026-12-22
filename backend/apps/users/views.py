from django.conf import settings
from google.oauth2 import id_token
from google.auth.transport.requests import Request
from google.auth.exceptions import GoogleAuthError
from rest_framework.throttling import ScopedRateThrottle

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import (
    CustomTokenObtainPairSerializer,
    GoogleAuthSerializer,
    UserProfileSerializer,
    UserRegisterSerializer,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = UserRegisterSerializer

    @extend_schema(
        summary="Реєстрація користувача",
        description="Створює нового користувача (гостя або власника житла)",
        tags=["Auth"],
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class CustomTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"
    serializer_class = CustomTokenObtainPairSerializer

    @extend_schema(
        summary="Вхід (Отримання JWT)",
        description="Повертає пару access/refresh токенів та об'єкт користувача",
        tags=["Auth"],
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = UserProfileSerializer

    @extend_schema(summary="Отримати або оновити свій профіль", tags=["Users"])
    def get_object(self):
        return self.request.user


class GoogleAuthView(APIView):
    permission_classes = (AllowAny,)
    serializer_class = GoogleAuthSerializer

    @extend_schema(
        summary="Вхід / Реєстрація через Google",
        request=GoogleAuthSerializer,
        tags=["Auth"],
    )
    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        id_token_str = serializer.validated_data["id_token"]

        if not settings.GOOGLE_CLIENT_ID:
            return Response({"detail": "Google sign-in is disabled."}, status=503)
        try:
            info = id_token.verify_oauth2_token(id_token_str, Request(), settings.GOOGLE_CLIENT_ID)
        except (GoogleAuthError, ValueError):
            return Response({"detail": "Invalid Google ID token."}, status=400)
        if not info.get("email_verified") or not info.get("email") or not info.get("sub"):
            return Response({"detail": "Verified account required."}, status=400)
        identity = "google:" + info["sub"]
        user = User.objects.filter(google_sub=info["sub"]).first()
        created = user is None
        if created:
            if User.objects.filter(email__iexact=info["email"]).exists():
                return Response({"detail": "Please sign in with your existing password."}, status=409)
            user = User.objects.create_user(
                username=identity,
                google_sub=info["sub"],
                email=info["email"],
                first_name=info.get("given_name", ""),
                last_name=info.get("family_name", ""),
            )
        if not user.is_active:
            return Response(status=403)
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserProfileSerializer(user).data,
                "is_new_user": created,
            }
        )
