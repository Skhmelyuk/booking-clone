import django_filters
from django.db.models import OuterRef, Exists
from .models import Property, Booking

class PropertyFilter(django_filters.FilterSet):
    city = django_filters.CharFilter(field_name='location__city', lookup_expr='icontains', label='Місто')
    country = django_filters.CharFilter(field_name='location__country', lookup_expr='icontains', label='Країна')
    guests = django_filters.NumberFilter(field_name='max_guests', lookup_expr='gte', label='Мінімум гостей')
    min_price = django_filters.NumberFilter(field_name='price_per_night', lookup_expr='gte', label='Ціна від')
    max_price = django_filters.NumberFilter(field_name='price_per_night', lookup_expr='lte', label='Ціна до')
    property_type = django_filters.ChoiceFilter(choices=Property.PROPERTY_TYPES, label='Тип житла')
    amenities = django_filters.BaseInFilter(field_name='amenities__id', distinct=True, label='ID зручностей')
    has_3d = django_filters.BooleanFilter(method='filter_has_3d', label='Лише з 3D туром')

    check_in = django_filters.DateFilter(method='filter_by_dates', label='Дата заїзду (YYYY-MM-DD)')
    check_out = django_filters.DateFilter(method='filter_by_dates', label='Дата виїзду (YYYY-MM-DD)')

    class Meta:
        model = Property
        fields = ['city', 'country', 'guests', 'min_price', 'max_price', 'property_type', 'amenities', 'has_3d']

    def filter_has_3d(self, queryset, name, value):
        if value:
            return queryset.filter(has_3d_tour=True)
        return queryset

    def filter_by_dates(self, queryset, name, value):
        check_in = self.data.get('check_in')
        check_out = self.data.get('check_out')

        if not check_in or not check_out:
            return queryset

        conflict_bookings = Booking.objects.filter(
            property=OuterRef('pk'),
            status__in=['pending', 'confirmed'],
            check_in__lt=check_out,
            check_out__gt=check_in
        )

        return queryset.annotate(is_conflict=Exists(conflict_bookings)).filter(is_conflict=False)

class Meta:
        model = Property
        fields = [
            'city', 'country', 'guests', 'min_price', 'max_price',
            'property_type', 'amenities', 'has_3d',
            'lat_min', 'lat_max', 'lng_min', 'lng_max'
        ]
    lat_min = django_filters.NumberFilter(field_name='latitude', lookup_expr='gte', label='Мін. широта')
    lat_max = django_filters.NumberFilter(field_name='latitude', lookup_expr='lte', label='Макс. широта')
    lng_min = django_filters.NumberFilter(field_name='longitude', lookup_expr='gte', label='Мін. довгота')
    lng_max = django_filters.NumberFilter(field_name='longitude', lookup_expr='lte', label='Макс. довгота')
