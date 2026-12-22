from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
    
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    
from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import HealthCheckView, RegisterView, UserProfileView

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/token/', TokenObtainPairView.as_view(), name='token-obtain'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('users/profile/', UserProfileView.as_view(), name='user-profile'),
]
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    HealthCheckView, RegisterView, UserProfileView, 
    PropertyViewSet, CheckAvailabilityView, CreateBookingView
)

router = DefaultRouter()
router.register(r'properties', PropertyViewSet, basename='property')

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/token/', TokenObtainPairView.as_view(), name='token-obtain'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('users/profile/', UserProfileView.as_view(), name='user-profile'),
    
    # Нові маршрути Фази 2
    path('bookings/check-availability/', CheckAvailabilityView.as_view(), name='booking-check-availability'),
    path('bookings/', CreateBookingView.as_view(), name='booking-create'),
    path('', include(router.urls)),
]
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    HealthCheckView, RegisterView, UserProfileView, 
    PropertyViewSet, CheckAvailabilityView, CreateBookingView,
    GuestBookingViewSet, FavoritesListView, FavoriteToggleView,
    OwnerPropertyViewSet, OwnerBookingsViewSet
)

router = DefaultRouter()
router.register(r'properties', PropertyViewSet, basename='property')
router.register(r'bookings/my', GuestBookingViewSet, basename='my-bookings')
router.register(r'owner/properties', OwnerPropertyViewSet, basename='owner-properties')
router.register(r'owner/bookings', OwnerBookingsViewSet, basename='owner-bookings')

urlpatterns = [
    path('health/', HealthCheckView.as_view(), name='health-check'),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/token/', TokenObtainPairView.as_view(), name='token-obtain'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('users/profile/', UserProfileView.as_view(), name='user-profile'),
    
    # Бронювання (Фаза 2)
    path('bookings/check-availability/', CheckAvailabilityView.as_view(), name='booking-check-availability'),
    path('bookings/', CreateBookingView.as_view(), name='booking-create'),
    
    # Обране (Фаза 3)
    path('favorites/', FavoritesListView.as_view(), name='favorites-list'),
    path('favorites/<int:property_id>/', FavoriteToggleView.as_view(), name='favorites-toggle'),
    
    path('', include(router.urls)),
]
from .views import (
    PropertyReviewListCreateView, ReviewOwnerReplyView,
    AdminPropertyModerateView, AdminStatsView
)


    path('properties/<int:property_id>/reviews/', PropertyReviewListCreateView.as_view(), name='property-reviews'),
    path('reviews/<int:pk>/reply/', ReviewOwnerReplyView.as_view(), name='review-owner-reply'),
    path('admin/properties/<int:pk>/moderate/', AdminPropertyModerateView.as_view(), name='admin-property-moderate'),
    path('admin/stats/', AdminStatsView.as_view(), name='admin-stats'),

    from .views import (
    ConversationListCreateView, ConversationMessagesView,
    ConversationMarkReadView, NotificationListView
)


    path('conversations/', ConversationListCreateView.as_view(), name='conversations-list-create'),
    path('conversations/<int:pk>/messages/', ConversationMessagesView.as_view(), name='conversation-messages'),
    path('conversations/<int:pk>/read/', ConversationMarkReadView.as_view(), name='conversation-mark-read'),
    path('notifications/', NotificationListView.as_view(), name='notifications-list'),
from .views import CreatePaymentIntentView, PaymentWebhookView


    path('payments/create-intent/', CreatePaymentIntentView.as_view(), name='payment-create-intent'),
    path('payments/webhook/', PaymentWebhookView.as_view(), name='payment-webhook'),