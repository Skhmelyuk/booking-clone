from datetime import date

from django.db import transaction
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import permissions, status, views, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Booking
from .serializers import (
    AvailabilityCheckSerializer,
    BookingCreateSerializer,
    MyBookingSerializer,
)


class CheckAvailabilityView(views.APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary='Перевірка доступності дат та попередній розрахунок ціни',
        request=AvailabilityCheckSerializer,
        responses={200: dict},
        tags=['Bookings'],
    )
    def post(self, request):
        serializer = AvailabilityCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        prop = serializer.validated_data['property_obj']
        check_in = serializer.validated_data['check_in']
        check_out = serializer.validated_data['check_out']

        is_busy = Booking.objects.filter(
            property=prop,
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
            check_in__lt=check_out,
            check_out__gt=check_in,
        ).exists()

        nights = (check_out - check_in).days
        base_price = nights * prop.price_per_night
        total_price = base_price + prop.cleaning_fee

        return Response(
            {
                'available': not is_busy,
                'property_id': str(prop.id),
                'check_in': check_in,
                'check_out': check_out,
                'nights_count': nights,
                'price_per_night': str(prop.price_per_night),
                'cleaning_fee': str(prop.cleaning_fee),
                'total_price': str(total_price),
                'message': 'Дати вільні для бронювання' if not is_busy else 'Обрані дати вже зайняті',
            }
        )


class CreateBookingView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary='Створення бронювання з транзакційним захистом від Overbooking та Mock оплатою',
        request=BookingCreateSerializer,
        responses={201: BookingCreateSerializer},
        tags=['Bookings'],
    )
    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        prop = serializer.validated_data['property_obj']
        check_in = serializer.validated_data['check_in']
        check_out = serializer.validated_data['check_out']
        guests = serializer.validated_data['guests_count']

        nights = (check_out - check_in).days
        total_price = (nights * prop.price_per_night) + prop.cleaning_fee

        with transaction.atomic():
            conflict_exists = (
                Booking.objects.select_for_update()
                .filter(
                    property=prop,
                    status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
                    check_in__lt=check_out,
                    check_out__gt=check_in,
                )
                .exists()
            )

            if conflict_exists:
                return Response(
                    {
                        'detail': 'Обрані дати вже щойно були заброньовані іншим гостем. Будь ласка, оберіть інші дати.'
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            booking = Booking.objects.create(
                user=request.user,
                property=prop,
                check_in=check_in,
                check_out=check_out,
                guests_count=guests,
                nights_count=nights,
                total_price=total_price,
                status=Booking.Status.CONFIRMED,
                payment_status='PAID_MOCK',
                guest_name=serializer.validated_data.get('guest_name')
                or f'{request.user.first_name} {request.user.last_name}'.strip(),
                guest_email=serializer.validated_data.get('guest_email') or request.user.email,
                guest_phone=serializer.validated_data.get('guest_phone') or (request.user.phone or ''),
                special_requests=serializer.validated_data.get('special_requests', ''),
            )

        return Response(BookingCreateSerializer(booking).data, status=status.HTTP_201_CREATED)


@extend_schema_view(
    list=extend_schema(summary='Список бронювань поточного гостя', tags=['Bookings Cabinet']),
    retrieve=extend_schema(summary='Деталі бронювання гостя', tags=['Bookings Cabinet']),
)
class GuestBookingViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Booking.objects.none()
        qs = (
            Booking.objects.filter(user=self.request.user)
            .select_related('user', 'property', 'property__location')
            .prefetch_related('property__images', 'property__images_3d', 'property__amenities')
        )
        status_filter = self.request.query_params.get('filter')
        today = date.today()

        if status_filter == 'active':
            return qs.filter(status=Booking.Status.CONFIRMED, check_out__gte=today).order_by('check_in')
        if status_filter == 'past':
            return qs.filter(
                status__in=[Booking.Status.CONFIRMED, Booking.Status.COMPLETED],
                check_out__lt=today,
            ).order_by('-check_out')
        if status_filter == 'cancelled':
            return qs.filter(status=Booking.Status.CANCELLED).order_by('-created_at')

        return qs.order_by('-created_at')

    @extend_schema(summary='Скасування бронювання гостем', tags=['Bookings Cabinet'])
    @action(detail=True, methods=['patch'], url_path='cancel')
    def cancel_booking(self, request, pk=None):
        booking = self.get_object()

        if booking.status == Booking.Status.CANCELLED:
            return Response(
                {'detail': 'Це бронювання вже було скасовано раніше.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.check_in < date.today():
            return Response(
                {'detail': 'Неможливо скасувати бронювання після настання дати заїзду.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.status = Booking.Status.CANCELLED
        booking.save(update_fields=['status'])

        return Response(
            MyBookingSerializer(booking, context={'request': request}).data,
            status=status.HTTP_200_OK,
        )
