from rest_framework import serializers
from .models import User

class UserRegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ('id', 'email', 'password', 'first_name', 'last_name', 'role')

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)

class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'email', 'first_name', 'last_name', 'phone', 'role', 'avatar')
from datetime import date
from rest_framework import serializers
from .models import User, Location, Amenity, Property, PropertyImage, Property3DRender, Booking

class LocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = ['id', 'city', 'country']

class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ['id', 'name', 'icon']

class Property3DRenderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Property3DRender
        fields = ['id', 'render_file', 'title']

class PropertyListSerializer(serializers.ModelSerializer):
    location = LocationSerializer(read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    renders_3d = Property3DRenderSerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = [
            'id', 'title', 'description', 'property_type', 'address', 
            'price_per_night', 'max_guests', 'bedrooms', 'bathrooms', 
            'location', 'amenities', 'has_3d_tour', 'renders_3d'
        ]

class AvailabilityCheckSerializer(serializers.Serializer):
    property_id = serializers.IntegerField()
    check_in = serializers.DateField()
    check_out = serializers.DateField()
    guests_count = serializers.IntegerField(default=1, min_value=1)

    def validate(self, attrs):
        check_in = attrs.get('check_in')
        check_out = attrs.get('check_out')

        if check_in < date.today():
            raise serializers.ValidationError({"check_in": "Дата заїзду не може бути у минулому."})
        if check_out <= check_in:
            raise serializers.ValidationError({"check_out": "Дата виїзду повинна бути пізнішою за дату заїзду."})

        try:
            prop = Property.objects.get(id=attrs.get('property_id'))
        except Property.DoesNotExist:
            raise serializers.ValidationError({"property_id": "Помешкання не знайдено."})

        if attrs.get('guests_count') > prop.max_guests:
            raise serializers.ValidationError({"guests_count": f"Перевищено ліміт гостей ({prop.max_guests})."})

        attrs['property_obj'] = prop
        return attrs

class MockPaymentCardSerializer(serializers.Serializer):
    card_number = serializers.CharField(max_length=19)
    exp_date = serializers.CharField(max_length=5)
    cvv = serializers.CharField(max_length=4)
    card_holder = serializers.CharField(max_length=120)

    def validate_card_number(self, value):
        digits_only = value.replace(" ", "")
        if not digits_only.isdigit() or len(digits_only) != 16:
            raise serializers.ValidationError("Номер картки повинен містити 16 цифр.")
        if digits_only.endswith("0000"):
            raise serializers.ValidationError("Платіж відхилено банком (тестова картка 0000).")
        return digits_only

class BookingCreateSerializer(serializers.ModelSerializer):
    property_id = serializers.IntegerField(write_only=True)
    payment_card = MockPaymentCardSerializer(write_only=True)

    class Meta:
        model = Booking
        fields = [
            'id', 'property_id', 'check_in', 'check_out', 
            'total_price', 'status', 'payment_card', 'created_at'
        ]
        read_only_fields = ['id', 'total_price', 'status', 'created_at']

    def validate(self, attrs):
        check_in = attrs.get('check_in')
        check_out = attrs.get('check_out')

        if check_in < date.today():
            raise serializers.ValidationError({"check_in": "Дата заїзду не може бути у минулому."})
        if check_out <= check_in:
            raise serializers.ValidationError({"check_out": "Дата виїзду повинна бути пізнішою за дату заїзду."})

        try:
            prop = Property.objects.get(id=attrs.get('property_id'))
        except Property.DoesNotExist:
            raise serializers.ValidationError({"property_id": "Помешкання не знайдено."})

        attrs['property_obj'] = prop
        return attrs

class PropertyImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = ['id', 'image', 'is_main']

class PropertyDetailSerializer(serializers.ModelSerializer):
    host = UserProfileSerializer(read_only=True)
    location = LocationSerializer(read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    images = PropertyImageSerializer(many=True, read_only=True)
    renders_3d = Property3DRenderSerializer(many=True, read_only=True)

    class Meta:
        model = Property
        fields = [
            'id', 'host', 'location', 'title', 'description', 'property_type',
            'address', 'price_per_night', 'max_guests', 'bedrooms', 'bathrooms',
            'amenities', 'images', 'renders_3d', 'has_3d_tour', 'created_at'
        ]

class MyBookingSerializer(serializers.ModelSerializer):
    property = PropertyListSerializer(read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id', 'property', 'check_in', 'check_out', 'total_price',
            'status', 'status_display', 'can_cancel', 'created_at'
        ]

    def get_can_cancel(self, obj):
        return obj.status in ['pending', 'confirmed'] and obj.check_in >= date.today()
from .models import Review
from .validators import validate_3d_render_image

class Property3DUploadSerializer(serializers.ModelSerializer):
    render_file = serializers.FileField(validators=[validate_3d_render_image])

    class Meta:
        model = Property3DRender
        fields = ['id', 'render_file', 'title']

class ReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.first_name', read_only=True)

    class Meta:
        model = Review
        fields = [
            'id', 'property', 'author_name', 'rating', 'comment',
            'is_verified_stay', 'owner_reply', 'owner_replied_at', 'created_at'
        ]
        read_only_fields = ['id', 'property', 'author_name', 'is_verified_stay', 'owner_reply', 'owner_replied_at', 'created_at']

class ReviewReplySerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ['owner_reply']

class Property3DRenderSerializer(serializers.ModelSerializer):
    class Meta:
        model = Property3DRender
        fields = ['id', 'render_file', 'title', 'is_360_panorama', 'hotspots']
class PropertyListSerializer(serializers.ModelSerializer):
    location = LocationSerializer(read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)
    renders_3d = Property3DRenderSerializer(many=True, read_only=True)
    latitude = serializers.SerializerMethodField()
    longitude = serializers.SerializerMethodField()

    class Meta:
        model = Property
        fields = [
            'id', 'title', 'description', 'property_type', 'address',
            'price_per_night', 'max_guests', 'bedrooms', 'bathrooms',
            'location', 'latitude', 'longitude', 'amenities', 'has_3d_tour', 'renders_3d'
        ]

    def get_latitude(self, obj):
        if obj.latitude is not None:
            return obj.latitude
        return obj.location.latitude if obj.location else None

    def get_longitude(self, obj):
        if obj.longitude is not None:
            return obj.longitude
        return obj.location.longitude if obj.location else None
from .models import Conversation, Message, Notification

class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.first_name', read_only=True)

    class Meta:
        model = Message
        fields = ['id', 'conversation', 'sender', 'sender_name', 'text', 'is_read', 'created_at']
        read_only_fields = ['id', 'conversation', 'sender', 'sender_name', 'is_read', 'created_at']

class ConversationSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source='property.title', read_only=True)
    guest_name = serializers.CharField(source='guest.first_name', read_only=True)
    owner_name = serializers.CharField(source='owner.first_name', read_only=True)
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ['id', 'property', 'property_title', 'guest', 'guest_name', 'owner', 'owner_name', 'last_message', 'updated_at']
        read_only_fields = ['id', 'owner', 'updated_at']

    def get_last_message(self, obj):
        msg = obj.messages.last()
        return MessageSerializer(msg).data if msg else None

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'title', 'body', 'event_type', 'is_read', 'created_at']
        read_only_fields = ['id', 'title', 'body', 'event_type', 'created_at']