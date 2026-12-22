from rest_framework import serializers

from apps.users.serializers import UserProfileSerializer
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    user = UserProfileSerializer(read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'user', 'property', 'booking', 'rating', 'comment', 'created_at']
        read_only_fields = ['id', 'user', 'property', 'booking', 'created_at']
