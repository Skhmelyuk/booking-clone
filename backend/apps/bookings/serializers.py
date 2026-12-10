import re
from datetime import date

from rest_framework import serializers

from apps.properties.models import Property
from apps.properties.serializers import PropertyListSerializer
from apps.users.serializers import UserProfileSerializer
from .models import Booking


class AvailabilityCheckSerializer(serializers.Serializer):
    property_id = serializers.UUIDField()
    check_in = serializers.DateField()
    check_out = serializers.DateField()
    guests_count = serializers.IntegerField(default=1, min_value=1)

    def validate(self, attrs):
        check_in = attrs.get('check_in')
        check_out = attrs.get('check_out')

        if check_in < date.today():
            raise serializers.ValidationError({'check_in': 'Дата заїзду не може бути у минулому.'})
        if check_out <= check_in:
            raise serializers.ValidationError({'check_out': 'Дата виїзду повинна бути пізнішою за дату заїзду.'})

        try:
            prop = Property.objects.get(id=attrs.get('property_id'), is_active=True)
        except Property.DoesNotExist:
            raise serializers.ValidationError({'property_id': 'Помешкання не знайдено або воно деактивоване.'})

        if attrs.get('guests_count') > prop.max_guests:
            raise serializers.ValidationError(
                {'guests_count': f'Максимальна кількість гостей для цього житла: {prop.max_guests}.'}
            )

        attrs['property_obj'] = prop
        return attrs


class MockPaymentCardSerializer(serializers.Serializer):
    card_number = serializers.CharField(max_length=19)
    exp_date = serializers.CharField(max_length=5)
    cvv = serializers.CharField(max_length=4)
    card_holder = serializers.CharField(max_length=120)

    def validate_card_number(self, value):
        digits_only = value.replace(' ', '').replace('-', '')
        if not digits_only.isdigit() or len(digits_only) != 16:
            raise serializers.ValidationError('Номер картки повинен містити рівно 16 цифр.')
        if digits_only.endswith('0000'):
            raise serializers.ValidationError('Платіж відхилено банком (тестова картка 0000).')
        return digits_only

    def validate_exp_date(self, value):
        if not re.match(r'^(0[1-9]|1[0-2])/\d{2}$', value):
            raise serializers.ValidationError('Термін дії картки повинен бути у форматі MM/YY.')
        month, year_short = map(int, value.split('/'))
        today = date.today()
        exp_year = 2000 + year_short
        if exp_year < today.year or (exp_year == today.year and month < today.month):
            raise serializers.ValidationError('Термін дії картки минув.')
        return value

    def validate_cvv(self, value):
        if not value.isdigit() or len(value) not in (3, 4):
            raise serializers.ValidationError('CVV код повинен містити 3 або 4 цифри.')
        return value


class BookingCreateSerializer(serializers.ModelSerializer):
    property_id = serializers.UUIDField(write_only=True)
    payment_card = MockPaymentCardSerializer(write_only=True)

    class Meta:
        model = Booking
        fields = [
            'id',
            'property_id',
            'check_in',
            'check_out',
            'guests_count',
            'nights_count',
            'total_price',
            'status',
            'payment_status',
            'guest_name',
            'guest_email',
            'guest_phone',
            'special_requests',
            'payment_card',
            'created_at',
        ]
        read_only_fields = ['id', 'nights_count', 'total_price', 'status', 'payment_status', 'created_at']

    def validate(self, attrs):
        check_in = attrs.get('check_in')
        check_out = attrs.get('check_out')

        if check_in < date.today():
            raise serializers.ValidationError({'check_in': 'Дата заїзду не може бути у минулому.'})
        if check_out <= check_in:
            raise serializers.ValidationError({'check_out': 'Дата виїзду повинна бути пізнішою за дату заїзду.'})

        try:
            prop = Property.objects.get(id=attrs.get('property_id'), is_active=True)
        except Property.DoesNotExist:
            raise serializers.ValidationError({'property_id': 'Помешкання не знайдено.'})

        if attrs.get('guests_count') > prop.max_guests:
            raise serializers.ValidationError(
                {'guests_count': f'Перевищено ліміт гостей ({prop.max_guests}).'}
            )

        attrs['property_obj'] = prop
        return attrs


class MyBookingSerializer(serializers.ModelSerializer):
    property = PropertyListSerializer(read_only=True)
    user = UserProfileSerializer(read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    can_cancel = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id',
            'property',
            'user',
            'check_in',
            'check_out',
            'guests_count',
            'nights_count',
            'total_price',
            'status',
            'status_display',
            'payment_status',
            'guest_name',
            'guest_email',
            'guest_phone',
            'special_requests',
            'can_cancel',
            'created_at',
        ]

    def get_can_cancel(self, obj) -> bool:
        return obj.status == Booking.Status.CONFIRMED and obj.check_in >= date.today()
