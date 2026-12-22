from rest_framework import generics, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import connection
from .models import User
from .serializers import UserRegisterSerializer, UserProfileSerializer

class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request):
        return Response({"status": "online", "database": "ok", "message": "Booking 3D API is running"})

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegisterSerializer
    permission_classes = [permissions.AllowAny]

class UserProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user
from django.db import transaction
from rest_framework import viewsets, generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema, extend_schema_view

from .models import Property, Property3DRender, Booking, User
from .filters import PropertyFilter
from .serializers import (
    UserRegisterSerializer, UserProfileSerializer, PropertyListSerializer, 
    Property3DRenderSerializer, AvailabilityCheckSerializer, BookingCreateSerializer
)

class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request):
        return Response({"status": "online", "database": "ok", "message": "Booking 3D API is running"})

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegisterSerializer
    permission_classes = [permissions.AllowAny]

class UserProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_object(self):
        return self.request.user

@extend_schema_view(
    list=extend_schema(summary="Каталог житла з фільтрацією", tags=["Properties"]),
    retrieve=extend_schema(summary="Деталі житла", tags=["Properties"]),
)
class PropertyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Property.objects.all().select_related('location', 'host').prefetch_related('amenities', 'renders_3d')
    serializer_class = PropertyListSerializer
    filterset_class = PropertyFilter
    ordering_fields = ['price_per_night', 'created_at']
    ordering = ['-created_at']

class CheckAvailabilityView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary="Перевірка доступності дат та розрахунок вартості",
        request=AvailabilityCheckSerializer,
        tags=["Bookings"]
    )
    def post(self, request):
        serializer = AvailabilityCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        prop = serializer.validated_data['property_obj']
        check_in = serializer.validated_data['check_in']
        check_out = serializer.validated_data['check_out']

        is_busy = Booking.objects.filter(
            property=prop,
            status__in=['pending', 'confirmed'],
            check_in__lt=check_out,
            check_out__gt=check_in
        ).exists()

        nights = (check_out - check_in).days
        total_price = nights * prop.price_per_night

        return Response({
            "available": not is_busy,
            "property_id": prop.id,
            "check_in": check_in,
            "check_out": check_out,
            "nights_count": nights,
            "price_per_night": str(prop.price_per_night),
            "total_price": str(total_price),
            "message": "Дати вільні для бронювання" if not is_busy else "Обрані дати вже зайняті"
        })

class CreateBookingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Транзакційне бронювання житла із захистом від Overbooking",
        request=BookingCreateSerializer,
        responses={201: BookingCreateSerializer},
        tags=["Bookings"]
    )
    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        prop = serializer.validated_data['property_obj']
        check_in = serializer.validated_data['check_in']
        check_out = serializer.validated_data['check_out']

        nights = (check_out - check_in).days
        total_price = nights * prop.price_per_night

        # --- ТРАНЗАКЦІЙНИЙ БЛОК З БЛОКУВАННЯМ РЯДКІВ (select_for_update) ---
        with transaction.atomic():
            conflict_exists = Booking.objects.select_for_update().filter(
                property=prop,
                status__in=['pending', 'confirmed'],
                check_in__lt=check_out,
                check_out__gt=check_in
            ).exists()

            if conflict_exists:
                return Response(
                    {"detail": "Обрані дати вже щойно були заброньовані іншим гостем."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            booking = Booking.objects.create(
                guest=request.user,
                property=prop,
                check_in=check_in,
                check_out=check_out,
                total_price=total_price,
                status='confirmed'
            )

        return Response(BookingCreateSerializer(booking).data, status=status.HTTP_201_CREATED)
from datetime import date
from rest_framework.decorators import action
from .models import UserFavorite
from .serializers import PropertyDetailSerializer, MyBookingSerializer


@extend_schema_view(
    list=extend_schema(summary="Каталог житла з фільтрацією", tags=["Properties"]),
    retrieve=extend_schema(summary="Детальна інформація про житло з 3D-модулем", tags=["Properties"]),
)
class PropertyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Property.objects.all().select_related('location', 'host').prefetch_related('amenities', 'renders_3d', 'images')
    filterset_class = PropertyFilter
    ordering_fields = ['price_per_night', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return PropertyDetailSerializer
        return PropertyListSerializer

    @extend_schema(
        summary="Календар зайнятих дат помешкання",
        responses={200: list},
        tags=["Properties"]
    )
    @action(detail=True, methods=['get'], url_path='calendar', permission_classes=[permissions.AllowAny])
    def calendar(self, request, pk=None):
        prop = self.get_object()
        active_bookings = Booking.objects.filter(
            property=prop,
            status__in=['pending', 'confirmed'],
            check_out__gte=date.today()
        ).values('check_in', 'check_out')
        return Response(list(active_bookings))

class GuestBookingViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Booking.objects.filter(guest=self.request.user).select_related('property', 'property__location').prefetch_related('property__amenities', 'property__renders_3d')
        status_filter = self.request.query_params.get('filter')
        today = date.today()

        if status_filter == 'active':
            return qs.filter(status__in=['pending', 'confirmed'], check_out__gte=today).order_by('check_in')
        elif status_filter == 'past':
            return qs.filter(check_out__lt=today).order_by('-check_out')
        elif status_filter == 'cancelled':
            return qs.filter(status='cancelled').order_by('-created_at')

        return qs.order_by('-created_at')

    @extend_schema(summary="Скасування бронювання гостем", tags=["Bookings Cabinet"])
    @action(detail=True, methods=['patch'], url_path='cancel')
    def cancel_booking(self, request, pk=None):
        booking = self.get_object()

        if booking.status == 'cancelled':
            return Response({"detail": "Це бронювання вже було скасовано раніше."}, status=status.HTTP_400_BAD_REQUEST)

        if booking.check_in < date.today():
            return Response({"detail": "Неможливо скасувати бронювання після настання дати заїзду."}, status=status.HTTP_400_BAD_REQUEST)

        booking.status = 'cancelled'
        booking.save()
        return Response(MyBookingSerializer(booking).data, status=status.HTTP_200_OK)



class FavoritesListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Список збережених об'єктів у Обраному", tags=["Favorites"])
    def get(self, request):
        favorites = UserFavorite.objects.filter(user=request.user).select_related('property', 'property__location')
        properties = [f.property for f in favorites]
        serializer = PropertyListSerializer(properties, many=True, context={'request': request})
        return Response(serializer.data)

class FavoriteToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Додати житло в Обране", tags=["Favorites"])
    def post(self, request, property_id):
        try:
            prop = Property.objects.get(id=property_id)
        except Property.DoesNotExist:
            return Response({"detail": "Помешкання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        UserFavorite.objects.get_or_create(user=request.user, property=prop)
        return Response({"status": "added", "property_id": prop.id}, status=status.HTTP_201_CREATED)

    @extend_schema(summary="Видалити житло з Обраного", tags=["Favorites"])
    def delete(self, request, property_id):
        UserFavorite.objects.filter(user=request.user, property_id=property_id).delete()
        return Response({"status": "removed", "property_id": property_id}, status=status.HTTP_204_NO_CONTENT)



class IsOwnerOrAdminPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (request.user.role in ['host', 'admin'] or request.user.is_staff)

class OwnerPropertyViewSet(viewsets.ModelViewSet):
    serializer_class = PropertyDetailSerializer
    permission_classes = [IsOwnerOrAdminPermission]

    def get_queryset(self):
        return Property.objects.filter(host=self.request.user).select_related('location').prefetch_related('images', 'renders_3d', 'amenities')

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)

class OwnerBookingsViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [IsOwnerOrAdminPermission]

    def get_queryset(self):
        return Booking.objects.filter(property__host=self.request.user).select_related('guest', 'property', 'property__location')
from django.utils import timezone
from django.db.models import Count, Avg
from .models import Review
from .serializers import Property3DUploadSerializer, ReviewSerializer, ReviewReplySerializer

# У класі PropertyViewSet оновіть queryset:
queryset = Property.objects.filter(
    is_active=True, moderation_status='approved'
).select_related('location', 'host').prefetch_related('amenities', 'renders_3d', 'images')


@extend_schema(summary="Завантаження 3D-рендеру з валідацією WebP/розміру", request=Property3DUploadSerializer, tags=["Properties"])
@action(detail=True, methods=['post'], url_path='images-3d', permission_classes=[permissions.IsAuthenticated])
def upload_3d_render(self, request, pk=None):
    prop = self.get_object()
    if prop.host != request.user and not request.user.is_staff:
        return Response({"detail": "Тільки власник може додавати 3D-рендери."}, status=status.HTTP_403_FORBIDDEN)

    serializer = Property3DUploadSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    render_obj = serializer.save(property=prop)
    prop.has_3d_tour = True
    prop.save(update_fields=['has_3d_tour'])
    return Response(Property3DRenderSerializer(render_obj).data, status=status.HTTP_201_CREATED)
# --- ВЕРИФІКОВАНІ ВІДГУКИ ---
class PropertyReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        return Review.objects.filter(property_id=self.kwargs['property_id']).select_related('author').order_by('-created_at')

    def perform_create(self, serializer):
        prop_id = self.kwargs['property_id']
        completed_booking = Booking.objects.filter(
            guest=self.request.user,
            property_id=prop_id,
            status='completed',
            review__isnull=True
        ).first()

        serializer.save(
            author=self.request.user,
            property_id=prop_id,
            booking=completed_booking,
            is_verified_stay=bool(completed_booking)
        )

class ReviewOwnerReplyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Відповідь власника житла на відгук", request=ReviewReplySerializer, tags=["Reviews"])
    def patch(self, request, pk):
        try:
            review = Review.objects.select_related('property').get(pk=pk)
        except Review.DoesNotExist:
            return Response({"detail": "Відгук не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        if review.property.host != request.user and not request.user.is_staff:
            return Response({"detail": "Відповідати може лише власник житла або адміністратор."}, status=status.HTTP_403_FORBIDDEN)

        serializer = ReviewReplySerializer(review, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(owner_replied_at=timezone.now())
        return Response(ReviewSerializer(review).data)


# --- МОДЕРАЦІЯ ТА АНАЛІТИКА АДМІНІСТРАТОРА ---
class IsAdminUserPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and (request.user.role == 'admin' or request.user.is_staff)

class AdminPropertyModerateView(APIView):
    permission_classes = [IsAdminUserPermission]

    @extend_schema(summary="Схвалення або відхилення оголошення модератором", tags=["Admin"])
    def post(self, request, pk):
        try:
            prop = Property.objects.get(pk=pk)
        except Property.DoesNotExist:
            return Response({"detail": "Помешкання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        new_status = request.data.get('moderation_status')
        if new_status not in ['approved', 'rejected']:
            return Response({"detail": "Дозволені статуси: approved або rejected."}, status=status.HTTP_400_BAD_REQUEST)

        prop.moderation_status = new_status
        prop.moderation_note = request.data.get('moderation_note', '')
        prop.save(update_fields=['moderation_status', 'moderation_note'])
        return Response({"id": prop.id, "moderation_status": prop.moderation_status, "moderation_note": prop.moderation_note})

class AdminStatsView(APIView):
    permission_classes = [IsAdminUserPermission]

    @extend_schema(summary="Розширена статистика платформи для адміністратора", tags=["Admin"])
    def get(self, request):
        bookings_by_status = dict(Booking.objects.values_list('status').annotate(count=Count('id')))
        pending_moderation = Property.objects.filter(moderation_status='pending_review').count()
        avg_check = Booking.objects.filter(status__in=['confirmed', 'completed']).aggregate(avg=Avg('total_price'))['avg'] or 0

        top_cities = list(
            Booking.objects.values('property__location__city')
            .annotate(bookings_count=Count('id'))
            .order_by('-bookings_count')[:5]
        )

        return Response({
            "bookings_by_status": bookings_by_status,
            "pending_moderation_properties": pending_moderation,
            "average_booking_price": round(float(avg_check), 2),
            "top_cities": top_cities
        })
from .tasks import send_booking_notification, send_chat_notification
from .models import Conversation, Message, Notification
from .serializers import MessageSerializer, ConversationSerializer, NotificationSerializer

:
transaction.on_commit(lambda: send_booking_notification.delay(booking.id, 'created'))


send_booking_notification.delay(booking.id, 'cancelled')

class ConversationListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Список діалогів поточного користувача", tags=["Messaging"])
    def get(self, request):
        qs = Conversation.objects.filter(
            models.Q(guest=request.user) | models.Q(owner=request.user)
        ).select_related('property', 'guest', 'owner')
        return Response(ConversationSerializer(qs, many=True).data)

    @extend_schema(summary="Почати або отримати діалог по об'єкту житла", tags=["Messaging"])
    def post(self, request):
        property_id = request.data.get('property_id')
        try:
            prop = Property.objects.select_related('host').get(id=property_id)
        except Property.DoesNotExist:
            return Response({"detail": "Помешкання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        if prop.host == request.user:
            return Response({"detail": "Власник не може розпочати діалог сам із собою."}, status=status.HTTP_400_BAD_REQUEST)

        conversation, created = Conversation.objects.get_or_create(
            property=prop,
            guest=request.user,
            owner=prop.host
        )
        code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
        return Response(ConversationSerializer(conversation).data, status=code)

class ConversationMessagesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_conversation_for_user(self, pk, user):
        try:
            conv = Conversation.objects.select_related('guest', 'owner', 'property').get(pk=pk)
        except Conversation.DoesNotExist:
            return None, Response({"detail": "Діалог не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        if user != conv.guest and user != conv.owner:
            return None, Response({"detail": "Немає доступу до цього діалогу."}, status=status.HTTP_403_FORBIDDEN)

        return conv, None

    @extend_schema(summary="Отримати повідомлення діалогу", tags=["Messaging"])
    def get(self, request, pk):
        conv, err = self._get_conversation_for_user(pk, request.user)
        if err:
            return err
        messages = conv.messages.select_related('sender').all()
        return Response(MessageSerializer(messages, many=True).data)

    @extend_schema(summary="Надіслати повідомлення у діалог", request=MessageSerializer, tags=["Messaging"])
    def post(self, request, pk):
        conv, err = self._get_conversation_for_user(pk, request.user)
        if err:
            return err

        serializer = MessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        msg = serializer.save(conversation=conv, sender=request.user)

        conv.save(update_fields=['updated_at'])

        recipient = conv.owner if request.user == conv.guest else conv.guest
        send_chat_notification.delay(
            recipient.id,
            request.user.first_name or request.user.email,
            conv.property.title,
            msg.text
        )

        return Response(MessageSerializer(msg).data, status=status.HTTP_201_CREATED)

class ConversationMarkReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Позначити вхідні повідомлення діалогу як прочитані", tags=["Messaging"])
    def patch(self, request, pk):
        try:
            conv = Conversation.objects.get(pk=pk)
        except Conversation.DoesNotExist:
            return Response({"detail": "Діалог не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        if request.user != conv.guest and request.user != conv.owner:
            return Response({"detail": "Немає доступу до цього діалогу."}, status=status.HTTP_403_FORBIDDEN)

        updated = conv.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)
        return Response({"marked_read": updated})



class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)
from django.core.cache import cache
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page

# Додайте декоратор кешування на метод list у PropertyViewSet:
@method_decorator(cache_page(60 * 5, key_prefix='properties_list'), name='list')
class PropertyViewSet(viewsets.ReadOnlyModelViewSet):
    
    import uuid
import stripe
from django.conf import settings

class CreatePaymentIntentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary="Створення платіжного наміру (Stripe / Mock Sandbox)", tags=["Payments"])
    def post(self, request):
        property_id = request.data.get('property_id')
        check_in = request.data.get('check_in')
        check_out = request.data.get('check_out')

        try:
            prop = Property.objects.get(id=property_id, is_active=True, moderation_status='approved')
        except Property.DoesNotExist:
            return Response({"detail": "Помешкання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

        from datetime import datetime
        d_in = datetime.strptime(check_in, '%Y-%m-%d').date()
        d_out = datetime.strptime(check_out, '%Y-%m-%d').date()
        nights = (d_out - d_in).days
        if nights <= 0:
            return Response({"detail": "Некоректний діапазон дат."}, status=status.HTTP_400_BAD_REQUEST)

        total_price = nights * prop.price_per_night

        with transaction.atomic():
            conflict = Booking.objects.select_for_update().filter(
                property=prop,
                status__in=['pending', 'confirmed'],
                check_in__lt=d_out,
                check_out__gt=d_in
            ).exists()
            if conflict:
                return Response({"detail": "Обрані дати вже зайняті."}, status=status.HTTP_400_BAD_REQUEST)

            intent_id = f"pi_mock_{uuid.uuid4().hex[:16]}"
            client_secret = f"{intent_id}_secret_test"

            if settings.PAYMENT_PROVIDER == 'stripe' and settings.STRIPE_SECRET_KEY:
                stripe.api_key = settings.STRIPE_SECRET_KEY
                intent = stripe.PaymentIntent.create(
                    amount=int(total_price * 100),
                    currency='uah',
                )
                intent_id = intent.id
                client_secret = intent.client_secret

            booking = Booking.objects.create(
                guest=request.user,
                property=prop,
                check_in=d_in,
                check_out=d_out,
                total_price=total_price,
                status='pending',
                payment_status='PENDING',
                payment_intent_id=intent_id
            )

        return Response({
            "booking_id": booking.id,
            "payment_intent_id": intent_id,
            "client_secret": client_secret,
            "amount": str(total_price),
            "provider": settings.PAYMENT_PROVIDER
        }, status=status.HTTP_201_CREATED)


class PaymentWebhookView(APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(summary="Webhook підтвердження або відхилення оплати", tags=["Payments"])
    def post(self, request):
        event_type = request.data.get('type')
        intent_id = request.data.get('payment_intent_id')

        # Перевірка реального підпису Stripe, якщо увімкнено провайдер stripe
        if settings.PAYMENT_PROVIDER == 'stripe' and settings.STRIPE_WEBHOOK_SECRET:
            sig_header = request.META.get('HTTP_STRIPE_SIGNATURE', '')
            try:
                event = stripe.Webhook.construct_event(
                    request.body, sig_header, settings.STRIPE_WEBHOOK_SECRET
                )
                event_type = event['type']
                intent_id = event['data']['object']['id']
            except Exception:
                return Response({"detail": "Невалідний підпис Webhook."}, status=status.HTTP_400_BAD_REQUEST)

        if not intent_id:
            return Response({"detail": "Відсутній payment_intent_id."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            try:
                booking = Booking.objects.select_for_update().get(payment_intent_id=intent_id)
            except Booking.DoesNotExist:
                return Response({"detail": "Бронювання не знайдено."}, status=status.HTTP_404_NOT_FOUND)

            
            if booking.payment_status in ['PAID_SANDBOX', 'FAILED']:
                return Response({"status": "already_processed", "booking_status": booking.status})

            if event_type == 'payment_intent.succeeded':
                booking.status = 'confirmed'
                booking.payment_status = 'PAID_SANDBOX'
                booking.save(update_fields=['status', 'payment_status'])
                transaction.on_commit(lambda: send_booking_notification.delay(booking.id, 'created'))
            elif event_type == 'payment_intent.payment_failed':
                booking.status = 'cancelled'
                booking.payment_status = 'FAILED'
                booking.save(update_fields=['status', 'payment_status'])

        return Response({"status": "processed", "booking_id": booking.id, "booking_status": booking.status})