from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    CustomTokenObtainPairView,
    GoogleAuthView,
    RegisterView,
    UserProfileView,
)

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/token/', CustomTokenObtainPairView.as_view(), name='auth-token'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='auth-token-refresh'),
    path('auth/google/', GoogleAuthView.as_view(), name='auth-google'),
    path('users/profile/', UserProfileView.as_view(), name='user-profile'),
]
