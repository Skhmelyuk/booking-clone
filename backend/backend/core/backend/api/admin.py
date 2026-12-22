from django.contrib import admin
from .models import User, Location, Amenity, Property, PropertyImage, Property3DRender, Booking, Review, Payment

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ('email', 'first_name', 'last_name', 'role', 'is_staff')
    search_fields = ('email', 'first_name', 'last_name')

admin.site.register(Location)
admin.site.register(Amenity)
admin.site.register(Property)
admin.site.register(PropertyImage)
admin.site.register(Property3DRender)
admin.site.register(Booking)
admin.site.register(Review)
admin.site.register(Payment)
# Замініть стандартну реєстрацію Property на:
@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = ('title', 'host', 'location', 'price_per_night', 'moderation_status', 'is_active')
    list_filter = ('moderation_status', 'is_active', 'property_type')
    actions = ['approve_selected', 'reject_selected']

    @admin.action(description="Схвалити вибрані оголошення")
    def approve_selected(self, request, queryset):
        queryset.update(moderation_status='approved')

    @admin.action(description="Відхилити вибрані оголошення")
    def reject_selected(self, request, queryset):
        queryset.update(moderation_status='rejected')