from celery import shared_task
from .models import Booking, Notification, User

@shared_task
def send_booking_notification(booking_id, event_type):
    try:
        booking = Booking.objects.select_related('guest', 'property', 'property__host').get(id=booking_id)
    except Booking.DoesNotExist:
        return

    if event_type == 'created':
        Notification.objects.create(
            user=booking.guest,
            title='Бронювання підтверджено',
            body=f'Ваше бронювання житла «{booking.property.title}» ({booking.check_in} — {booking.check_out}) оформлено.',
            event_type='booking_created'
        )
        Notification.objects.create(
            user=booking.property.host,
            title='Нове бронювання',
            body=f'Гість забронював ваше житло «{booking.property.title}» на {booking.check_in} — {booking.check_out}.',
            event_type='booking_created'
        )
    elif event_type == 'cancelled':
        Notification.objects.create(
            user=booking.guest,
            title='Бронювання скасовано',
            body=f'Бронювання житла «{booking.property.title}» на {booking.check_in} — {booking.check_out} скасовано.',
            event_type='booking_cancelled'
        )
        Notification.objects.create(
            user=booking.property.host,
            title='Бронювання скасовано гостем',
            body=f'Бронювання для житла «{booking.property.title}» ({booking.check_in} — {booking.check_out}) було скасовано.',
            event_type='booking_cancelled'
        )

@shared_task
def send_chat_notification(recipient_id, sender_name, property_title, text_preview):
    try:
        recipient = User.objects.get(id=recipient_id)
    except User.DoesNotExist:
        return

    Notification.objects.create(
        user=recipient,
        title=f'Нове повідомлення від {sender_name}',
        body=f'Житло «{property_title}»: {text_preview[:100]}',
        event_type='chat_message'
    )