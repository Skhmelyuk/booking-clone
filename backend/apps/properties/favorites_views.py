from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status, views
from rest_framework.response import Response

from apps.reviews.models import Favorite
from .models import Property
from .serializers import PropertyListSerializer


class FavoriteStatusSerializer(serializers.Serializer):
    status = serializers.CharField()
    property_id = serializers.UUIDField()


class FavoritesListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = PropertyListSerializer

    @extend_schema(
        summary="Список збережених об'єктів у Обраному",
        responses={200: PropertyListSerializer(many=True)},
        tags=["Favorites"],
    )
    def get(self, request):
        favorites = (
            Favorite.objects.filter(user=request.user)
            .select_related("property", "property__location")
            .prefetch_related("property__images", "property__images_3d", "property__amenities")
            .order_by("-created_at")
        )
        properties = [
            fav.property
            for fav in favorites
            if fav.property.is_active and fav.property.moderation_status == "APPROVED"
        ]
        serializer = PropertyListSerializer(properties, many=True, context={"request": request})
        return Response(serializer.data)


class FavoriteToggleView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = FavoriteStatusSerializer

    @extend_schema(
        summary="Додати житло в Обране",
        request=None,
        responses={201: FavoriteStatusSerializer},
        tags=["Favorites"],
    )
    def post(self, request, property_id):
        try:
            prop = Property.objects.get(id=property_id, is_active=True, moderation_status="APPROVED")
        except Property.DoesNotExist:
            return Response({"detail": "Помешкання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        Favorite.objects.get_or_create(user=request.user, property=prop)
        return Response({"status": "added", "property_id": str(prop.id)}, status=status.HTTP_201_CREATED)

    @extend_schema(
        summary="Видалити житло з Обраного",
        responses={204: None},
        tags=["Favorites"],
    )
    def delete(self, request, property_id):
        Favorite.objects.filter(user=request.user, property_id=property_id).delete()
        return Response(
            {"status": "removed", "property_id": str(property_id)},
            status=status.HTTP_204_NO_CONTENT,
        )
