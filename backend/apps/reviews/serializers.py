from rest_framework import serializers

from apps.users.serializers import PublicUserSerializer
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    user = PublicUserSerializer(read_only=True)

    class Meta:
        model = Review
        fields = [
            "id",
            "user",
            "property",
            "booking",
            "rating",
            "comment",
            "owner_reply",
            "owner_replied_at",
            "is_verified_stay",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "user",
            "property",
            "booking",
            "owner_reply",
            "owner_replied_at",
            "is_verified_stay",
            "created_at",
        ]
