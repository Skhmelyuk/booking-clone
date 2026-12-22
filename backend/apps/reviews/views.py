from django.utils import timezone
from django.db import transaction
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions
from rest_framework.exceptions import ValidationError

from apps.properties.models import Property
from .models import Review
from .serializers import ReviewSerializer


class PropertyReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Review.objects.none()
        property_id = self.kwargs["property_id"]
        return (
            Review.objects.filter(
                property_id=property_id, property__is_active=True, property__moderation_status="APPROVED"
            )
            .select_related("user")
            .order_by("-created_at")
        )

    @extend_schema(summary="Список відгуків про помешкання", tags=["Reviews"])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary="Додати відгук про помешкання (1-10)", tags=["Reviews"])
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)

    @transaction.atomic
    def perform_create(self, serializer):
        prop = get_object_or_404(
            Property.objects.select_for_update(),
            moderation_status="APPROVED",
            id=self.kwargs["property_id"],
            is_active=True,
        )
        if Review.objects.filter(user=self.request.user, property=prop).exists():
            raise ValidationError({"detail": "Ви вже залишили відгук для цього помешкання."})
        stay = prop.bookings.filter(
            user=self.request.user, status="COMPLETED", check_out__lt=timezone.localdate()
        ).first()
        if not stay:
            raise ValidationError({"detail": "Відгук доступний після завершення проживання."})
        serializer.save(user=self.request.user, property=prop, booking=stay, is_verified_stay=True)


class ReplySerializer(serializers.Serializer):
    owner_reply = serializers.CharField(max_length=2000)


class Reply(generics.GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = ReplySerializer

    def patch(self, request, pk):
        review = get_object_or_404(Review.objects.select_related("property"), pk=pk)
        if review.property.owner_id != request.user.pk and not (
            request.user.is_staff or request.user.role == "ADMIN"
        ):
            raise PermissionDenied()
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        review.owner_reply = data.validated_data["owner_reply"]
        review.owner_replied_at = timezone.now()
        review.save(update_fields=["owner_reply", "owner_replied_at"])
        return Response(ReviewSerializer(review).data)


class MyReviews(generics.ListAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return (
            Review.objects.filter(user=self.request.user)
            if not getattr(self, "swagger_fake_view", False)
            else Review.objects.none()
        )
