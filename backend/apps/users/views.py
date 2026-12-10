import json
import urllib.request

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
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
        summary='Реєстрація користувача',
        description='Створює нового користувача (гостя або власника житла)',
        tags=['Auth'],
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

    @extend_schema(
        summary='Вхід (Отримання JWT)',
        description="Повертає пару access/refresh токенів та об'єкт користувача",
        tags=['Auth'],
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class UserProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = UserProfileSerializer

    @extend_schema(summary='Отримати або оновити свій профіль', tags=['Users'])
    def get_object(self):
        return self.request.user


class GoogleAuthView(APIView):
    permission_classes = (AllowAny,)
    serializer_class = GoogleAuthSerializer

    @extend_schema(
        summary='Вхід / Реєстрація через Google',
        request=GoogleAuthSerializer,
        tags=['Auth'],
    )
    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        id_token_str = serializer.validated_data['id_token']

        try:
            req = urllib.request.Request(
                f'https://oauth2.googleapis.com/tokeninfo?id_token={id_token_str}'
            )
            with urllib.request.urlopen(req, timeout=5) as resp:
                idinfo = json.loads(resp.read().decode('utf-8'))

            email = idinfo.get('email')
            if not email:
                return Response(
                    {'error': 'Google token does not contain email.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            first_name = idinfo.get('given_name', '')
            last_name = idinfo.get('family_name', '')

            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    'username': email,
                    'first_name': first_name,
                    'last_name': last_name,
                    'role': User.Role.USER,
                },
            )

            refresh = RefreshToken.for_user(user)
            return Response(
                {
                    'access': str(refresh.access_token),
                    'refresh': str(refresh),
                    'user': {
                        'id': str(user.id),
                        'email': user.email,
                        'first_name': user.first_name,
                        'last_name': user.last_name,
                        'phone': user.phone,
                        'role': user.role,
                    },
                    'is_new_user': created,
                },
                status=status.HTTP_200_OK,
            )
        except Exception as exc:
            return Response(
                {'error': f'Invalid Google token: {exc}'},
                status=status.HTTP_400_BAD_REQUEST,
            )
