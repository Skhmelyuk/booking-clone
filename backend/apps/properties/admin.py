from django.contrib import admin

from .models import Amenity, Location, Property, Property3DImage, PropertyImage


class PropertyImageInline(admin.TabularInline):
    model = PropertyImage
    extra = 1


class Property3DImageInline(admin.TabularInline):
    model = Property3DImage
    extra = 1


@admin.register(Property)
class PropertyAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'location',
        'owner',
        'price_per_night',
        'property_type',
        'rating_avg',
        'reviews_count',
        'is_active',
    )
    list_filter = ('is_active', 'property_type', 'location__city')
    search_fields = ('title', 'address', 'location__city')
    inlines = [PropertyImageInline, Property3DImageInline]


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = ('city', 'country', 'latitude', 'longitude')
    search_fields = ('city', 'country')


@admin.register(Amenity)
class AmenityAdmin(admin.ModelAdmin):
    list_display = ('name', 'icon_name', 'category')
    list_filter = ('category',)
    search_fields = ('name',)
