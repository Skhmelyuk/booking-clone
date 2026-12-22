from django.contrib import admin

from .models import Booking


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'property',
        'user',
        'check_in',
        'check_out',
        'nights_count',
        'total_price',
        'status',
        'payment_status',
    )
    list_filter = ('status', 'payment_status', 'check_in')
    search_fields = ('property__title', 'user__email', 'guest_email', 'guest_name')
    readonly_fields = ('created_at',)
