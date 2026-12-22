from celery import shared_task
from apps.bookings.models import Booking
from .models import Message, Notification


@shared_task
def send_booking_notification(booking_id, event_type):
    booking = Booking.objects.select_related("property").get(pk=booking_id)
    for uid, target in ((booking.user_id, "/cabinet"), (booking.property.owner_id, "/owner")):
        Notification.objects.get_or_create(
            key=f"{booking_id}:{event_type}:{uid}",
            defaults=dict(user_id=uid, title=booking.property.title, event=event_type, target=target),
        )


@shared_task
def message_notice(pk):
    message = Message.objects.select_related("conversation__property").filter(pk=pk, is_read=False).first()
    if message:
        chat = message.conversation
        uid = chat.guest_id if message.sender_id == chat.owner_id else chat.owner_id
        Notification.objects.get_or_create(
            key=f"message:{pk}",
            defaults=dict(
                user_id=uid, event="MESSAGE", title=chat.property.title, target=f"/messages?id={chat.pk}"
            ),
        )


@shared_task
def sweep():
    from apps.bookings.services import sweep as complete

    return complete()
