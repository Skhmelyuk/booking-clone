from rest_framework import serializers

from apps.reviews.models import Favorite
from apps.users.serializers import UserProfileSerializer
from .models import Amenity, Location, Property, Property3DImage, PropertyImage


class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = ['id', 'city', 'country', 'latitude', 'longitude']


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ['id', 'name', 'icon_name', 'category']


class PropertyImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ['id', 'image', 'is_cover', 'display_order']


class Property3DImageDetailSerializer(serializers.ModelSerializer):
    room_type_display = serializers.CharField(source='get_room_type_display', read_only=True)

    class Meta:
        model = Property3DImage
        fields = [
            'id',
            'image',
            'room_type',
            'room_type_display',
            'camera_angle',
            'render_engine',
            'display_order',
            'created_at',
        ]


class Property3DUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = Property3DImage
        fields = ['image', 'room_type', 'camera_angle', 'render_engine', 'display_order']


class PropertyImageUploadSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ['image', 'is_cover', 'display_order']


class PropertyListSerializer(serializers.ModelSerializer):
    location = LocationSerializer(read_only=True)
    cover_image = serializers.SerializerMethodField()
    has_3d = serializers.SerializerMethodField()
    amenities = AmenitySerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = [
            'id',
            'title',
            'property_type',
            'address',
            'price_per_night',
            'cleaning_fee',
            'max_guests',
            'bedrooms_count',
            'bathrooms_count',
            'rating_avg',
            'reviews_count',
            'location',
            'cover_image',
            'has_3d',
            'amenities',
        ]

    def get_cover_image(self, obj) -> str | None:
        cover = obj.images.filter(is_cover=True).first() or obj.images.first()
        if cover and cover.image:
            request = self.context.get('request')
            return request.build_absolute_uri(cover.image.url) if request else cover.image.url
        return None

    def get_has_3d(self, obj) -> bool:
        return obj.images_3d.exists()


class PropertyDetailSerializer(serializers.ModelSerializer):
    owner = UserProfileSerializer(read_only=True)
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
            'id',
            'owner',
            'location',
            'title',
            'description',
            'property_type',
            'address',
            'price_per_night',
            'cleaning_fee',
            'max_guests',
            'bedrooms_count',
            'bathrooms_count',
            'rating_avg',
            'reviews_count',
            'is_active',
            'amenities',
            'images',
            'images_3d',
            'cover_image',
            'has_3d',
            'is_favorite',
            'created_at',
        ]

    def get_has_3d(self, obj) -> bool:
        return obj.images_3d.exists()

    def get_cover_image(self, obj) -> str | None:
        cover = obj.images.filter(is_cover=True).first() or obj.images.first()
        if cover and cover.image:
            request = self.context.get('request')
            return request.build_absolute_uri(cover.image.url) if request else cover.image.url
        return None

    def get_is_favorite(self, obj) -> bool:
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return Favorite.objects.filter(user=request.user, property=obj).exists()
        return False


class OwnerPropertyWriteSerializer(serializers.ModelSerializer):
    location_id = serializers.PrimaryKeyRelatedField(
        queryset=Location.objects.all(),
        source='location',
    )
    amenity_ids = serializers.PrimaryKeyRelatedField(
        queryset=Amenity.objects.all(),
        source='amenities',
        many=True,
        required=False,
    )

    class Meta:
        model = Property
        fields = [
            'id',
            'location_id',
            'title',
            'description',
            'property_type',
            'address',
            'price_per_night',
            'cleaning_fee',
            'max_guests',
            'bedrooms_count',
            'bathrooms_count',
            'amenity_ids',
            'is_active',
        ]
        read_only_fields = ['id']
