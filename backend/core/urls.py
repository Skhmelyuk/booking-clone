from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.bookings.views import CheckAvailabilityView, CreateBookingView, GuestBookingViewSet
from apps.properties.favorites_views import FavoritesListView, FavoriteToggleView
from apps.properties.owner_views import OwnerBookingsViewSet, OwnerPropertyViewSet
from apps.properties.views import AmenityListView, LocationListView, PropertyViewSet
from apps.reviews.views import PropertyReviewListCreateView
from core.views import AdminStatsView, HealthCheckView

from apps.reviews.views import MyReviews, Reply
from apps.properties.moderation import Moderate
from apps.messaging.views import Chats, Notices
from apps.bookings.payments import CreateIntent, StripeWebhook

router = DefaultRouter()
router.register("conversations", Chats, basename="chat")
router.register("notifications", Notices, basename="notification")
router.register(r"properties", PropertyViewSet, basename="property")
router.register(r"bookings/my", GuestBookingViewSet, basename="my-bookings")
router.register(r"owner/properties", OwnerPropertyViewSet, basename="owner-properties")
router.register(r"owner/bookings", OwnerBookingsViewSet, basename="owner-bookings")

urlpatterns = [
    path("api/reviews/my/", MyReviews.as_view()),
    path("api/reviews/<uuid:pk>/reply/", Reply.as_view()),
    path("api/admin/properties/<uuid:pk>/moderate/", Moderate.as_view()),
    path("api/payments/create-intent/", CreateIntent.as_view()),
    path("api/payments/webhook/", StripeWebhook.as_view()),
    path("admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="api-health"),
    path("api/admin/stats/", AdminStatsView.as_view(), name="admin-stats"),
    path("api/", include("apps.users.urls")),
    # Lookup directories
    path("api/locations/", LocationListView.as_view(), name="location-list"),
    path("api/amenities/", AmenityListView.as_view(), name="amenity-list"),
    # Bookings & availability
    path(
        "api/bookings/check-availability/",
        CheckAvailabilityView.as_view(),
        name="booking-check-availability",
    ),
    path("api/bookings/", CreateBookingView.as_view(), name="booking-create"),
    path(
        "api/bookings/<uuid:pk>/cancel/",
        GuestBookingViewSet.as_view({"patch": "cancel_booking"}),
        name="booking-cancel-alias",
    ),
    # Reviews & Favorites
    path(
        "api/properties/<uuid:property_id>/reviews/",
        PropertyReviewListCreateView.as_view(),
        name="property-reviews",
    ),
    path("api/favorites/", FavoritesListView.as_view(), name="favorites-list"),
    path(
        "api/favorites/<uuid:property_id>/",
        FavoriteToggleView.as_view(),
        name="favorites-toggle",
    ),
    # Router endpoints (properties, bookings/my, owner/properties, owner/bookings)
    path("api/", include(router.urls)),
    # OpenAPI 3 Schema & Swagger UI
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
