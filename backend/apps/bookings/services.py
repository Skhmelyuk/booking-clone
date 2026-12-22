from datetime import date, timedelta
from django.utils import timezone
from django.db import transaction
from rest_framework.exceptions import ValidationError
from apps.properties.models import Property
from apps.properties.cache import invalidate
from .models import Booking


def notify(booking):
    from apps.messaging.tasks import send_booking_notification

    transaction.on_commit(
        lambda: send_booking_notification.delay(str(booking.pk), booking.status), robust=True
    )


def sweep():
    completed = Booking.objects.filter(status="CONFIRMED", check_out__lt=date.today()).update(
        status="COMPLETED"
    )
    expired = Booking.objects.filter(
        status="PENDING", created_at__lte=timezone.now() - timedelta(minutes=15)
    ).update(status="CANCELLED", payment_status="EXPIRED")
    if completed or expired:
        invalidate()
    return completed, expired


def busy(prop, start, end):
    overlap = dict(check_in__lt=end, check_out__gt=start)
    return (
        prop.closures.filter(**overlap).exists()
        or prop.bookings.filter(status__in=["CONFIRMED", "PENDING"], **overlap).exists()
    )


def quote(prop, start, end):
    nights = (end - start).days
    return nights, nights * prop.price_per_night + prop.cleaning_fee


@transaction.atomic
def reserve(user, data, pending=False):
    # Serialize even the first two bookings, when no overlapping rows exist yet.
    prop = (
        Property.objects.select_for_update()
        .filter(pk=data["property_id"], moderation_status="APPROVED", is_active=True)
        .first()
    )
    start, end = data["check_in"], data["check_out"]
    if not prop or data["guests_count"] > prop.max_guests or busy(prop, start, end):
        raise ValidationError({"detail": "Житло недоступне на обрані дати."})
    nights, total = quote(prop, start, end)
    if total > 99999999 or data.get("expected_total", total) != total:
        raise ValidationError({"detail": "Перевірте оновлену вартість."})
    booking = Booking.objects.create(
        user=user,
        property=prop,
        check_in=start,
        check_out=end,
        guests_count=data["guests_count"],
        nights_count=nights,
        total_price=total,
        status="PENDING" if pending else "CONFIRMED",
        payment_status="UNPAID" if pending else "PAID_MOCK",
        guest_name=data.get("guest_name") or user.get_full_name(),
        guest_email=data.get("guest_email") or user.email,
        guest_phone=data.get("guest_phone") or user.phone or "",
        special_requests=data.get("special_requests", ""),
    )
    if not pending:
        notify(booking)
    return booking
