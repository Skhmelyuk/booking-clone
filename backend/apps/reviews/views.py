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
        if self.request.method == 'POST':
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Review.objects.none()
        property_id = self.kwargs['property_id']
        return Review.objects.filter(property_id=property_id).select_related('user').order_by('-created_at')

    @extend_schema(summary='Список відгуків про помешкання', tags=['Reviews'])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary='Додати відгук про помешкання (1-10)', tags=['Reviews'])
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)

    def perform_create(self, serializer):
        prop = get_object_or_404(Property, id=self.kwargs['property_id'], is_active=True)
        if Review.objects.filter(user=self.request.user, property=prop).exists():
            raise ValidationError({'detail': 'Ви вже залишили відгук для цього помешкання.'})
        serializer.save(user=self.request.user, property=prop)
