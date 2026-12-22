from rest_framework import serializers
from .validators import validate_render

from apps.reviews.models import Favorite
from apps.users.serializers import PublicUserSerializer
from .models import Amenity, Location, Property, Property3DImage, PropertyImage


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = ["id", "city", "country", "latitude", "longitude"]


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ["id", "name", "icon_name", "category"]


class PropertyImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ["id", "image", "is_cover", "display_order"]


class Property3DImageDetailSerializer(serializers.ModelSerializer):
    room_type_display = serializers.CharField(source="get_room_type_display", read_only=True)

    class Meta:
        model = Property3DImage
        fields = [
            "id",
            "image",
            "room_type",
            "room_type_display",
            "camera_angle",
            "hotspots",
            "is_360_panorama",
            "render_engine",
            "display_order",
            "created_at",
        ]


class Property3DUploadSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(validators=[validate_render])
    hotspots = serializers.JSONField(required=False)

    def validate(self, data):
        if data.get("is_360_panorama"):
            image = data["image"].image
            if image.width != 2 * image.height:
                raise serializers.ValidationError({"image": "360° image must have a 2:1 aspect ratio."})
        spots = data.get("hotspots", [])
        if not isinstance(spots, list) or len(spots) > 32:
            raise serializers.ValidationError({"hotspots": "Expected up to 32 hotspots."})
        for spot in spots:
            if (
                not isinstance(spot, dict)
                or not isinstance(spot.get("label"), str)
                or not all(
                    isinstance(spot.get(k), (int, float)) and abs(spot[k]) <= limit
                    for k, limit in [("pitch", 90), ("yaw", 180)]
                )
                or not (
                    spot.get("target_room_type") in Property3DImage.RoomType.values
                    or isinstance(spot.get("target_render_id"), str)
                )
            ):
                raise serializers.ValidationError({"hotspots": "Invalid hotspot"})
        return data

    class Meta:
        model = Property3DImage
        fields = [
            "is_360_panorama",
            "hotspots",
            "image",
            "room_type",
            "camera_angle",
            "render_engine",
            "display_order",
        ]


class PropertyImageUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ["image", "is_cover", "display_order"]


class Coordinates(serializers.ModelSerializer):
    latitude = serializers.SerializerMethodField()
    longitude = serializers.SerializerMethodField()

    def get_latitude(self, obj) -> float | None:
        return obj.latitude if obj.latitude is not None else obj.location.latitude

    def get_longitude(self, obj) -> float | None:
        return obj.longitude if obj.longitude is not None else obj.location.longitude


class PropertyListSerializer(Coordinates):
    location = LocationSerializer(read_only=True)
    cover_image = serializers.SerializerMethodField()
    has_3d = serializers.SerializerMethodField()
    amenities = AmenitySerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = [
            "id",
            "title",
            "property_type",
            "address",
            "price_per_night",
            "cleaning_fee",
            "max_guests",
            "bedrooms_count",
            "bathrooms_count",
            "rating_avg",
            "latitude",
            "longitude",
            "reviews_count",
            "location",
            "cover_image",
            "has_3d",
            "amenities",
        ]

    def get_cover_image(self, obj) -> str | None:
        images = list(obj.images.all())
        cover = next((i for i in images if i.is_cover), images[0] if images else None)
        if cover and cover.image:
            request = self.context.get("request")
            return request.build_absolute_uri(cover.image.url) if request else cover.image.url
        return None

    def get_has_3d(self, obj) -> bool:
        return obj.images_3d.exists()


class PropertyDetailSerializer(Coordinates):
    owner = PublicUserSerializer(read_only=True)
    location = LocationSerializer(read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    images = PropertyImageSerializer(many=True, read_only=True)
    images_3d = Property3DImageDetailSerializer(many=True, read_only=True)
    has_3d = serializers.SerializerMethodField()
    cover_image = serializers.SerializerMethodField()
    is_favorite = serializers.SerializerMethodField()

    class Meta:
        model = Property
        fields = [
            "id",
            "owner",
            "location",
            "title",
            "description",
            "house_rules",
            "property_type",
            "address",
            "price_per_night",
            "cleaning_fee",
            "max_guests",
            "bedrooms_count",
            "bathrooms_count",
            "rating_avg",
            "latitude",
            "longitude",
            "reviews_count",
            "is_active",
            "amenities",
            "images",
            "images_3d",
            "cover_image",
            "has_3d",
            "is_favorite",
            "created_at",
        ]

    def get_has_3d(self, obj) -> bool:
        return obj.images_3d.exists()

    def get_cover_image(self, obj) -> str | None:
        images = list(obj.images.all())
        cover = next((i for i in images if i.is_cover), images[0] if images else None)
        if cover and cover.image:
            request = self.context.get("request")
            return request.build_absolute_uri(cover.image.url) if request else cover.image.url
        return None

    def get_is_favorite(self, obj) -> bool:
        request = self.context.get("request")
        if request and request.user and request.user.is_authenticated:
            return Favorite.objects.filter(user=request.user, property=obj).exists()
        return False


class OwnerDetailSerializer(PropertyDetailSerializer):
    class Meta(PropertyDetailSerializer.Meta):
        fields = PropertyDetailSerializer.Meta.fields + ["moderation_status", "moderation_note", "closures"]

    closures = serializers.SerializerMethodField()

    def get_closures(self, obj) -> list[dict]:
        return list(obj.closures.values("id", "check_in", "check_out"))


class OwnerPropertyWriteSerializer(serializers.ModelSerializer):
    def validate(self, data):
        for key, low, high in [
            ("max_guests", 1, 1000),
            ("cleaning_fee", 0, 99999999),
            ("latitude", -90, 90),
            ("longitude", -180, 180),
        ]:
            if data.get(key) is not None and not low <= data[key] <= high:
                raise serializers.ValidationError({key: "Out of range"})
        return data

    location_id = serializers.PrimaryKeyRelatedField(
        queryset=Location.objects.all(),
        source="location",
    )
    amenity_ids = serializers.PrimaryKeyRelatedField(
        queryset=Amenity.objects.all(),
        source="amenities",
        many=True,
        required=False,
    )

    class Meta:
        model = Property
        fields = [
            "id",
            "location_id",
            "latitude",
            "longitude",
            "title",
            "description",
            "house_rules",
            "property_type",
            "address",
            "price_per_night",
            "cleaning_fee",
            "max_guests",
            "bedrooms_count",
            "bathrooms_count",
            "amenity_ids",
            "is_active",
        ]
        read_only_fields = ["id"]
