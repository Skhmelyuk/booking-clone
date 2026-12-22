import django_filters
from django.db.models import Exists, OuterRef, Q
from django.db.models.functions import Coalesce
from .models import ClosedPeriod

from apps.bookings.models import Booking
from .models import Property


class AmenityListFilter(django_filters.BaseInFilter, django_filters.UUIDFilter):
    pass


DESTINATIONS = {
    "lviv": "Львів",
    "kyiv": "Київ",
    "odesa": "Одеса",
    "odessa": "Одеса",
    "bukovel": "Буковель",
    "warsaw": "Варшава",
    "barcelona": "Барселона",
    "ukraine": "Україна",
    "spain": "Іспанія",
    "poland": "Польща",
}


class PropertyFilter(django_filters.FilterSet):
    """Фільтр каталогу помешкань за містом, датами, гостями, ціною, типом, зручностями та 3D."""

    min_rating = django_filters.NumberFilter(field_name="rating_avg", lookup_expr="gte")
    destination = django_filters.CharFilter(method="destination_filter")

    def destination_filter(self, qs, name, value):
        value = DESTINATIONS.get(value.casefold(), value)
        if name in ("city", "country"):
            return qs.filter(**{f"location__{name}__icontains": value})
        return qs.filter(Q(location__city__icontains=value) | Q(location__country__icontains=value))

    lat_min = django_filters.NumberFilter(method="bounds")
    lat_max = django_filters.NumberFilter(method="bounds")
    lng_min = django_filters.NumberFilter(method="bounds")
    lng_max = django_filters.NumberFilter(method="bounds")

    def bounds(self, qs, name, value):
        field = "latitude" if name.startswith("lat") else "longitude"
        op = "gte" if name.endswith("min") else "lte"
        return qs.alias(coord=Coalesce(field, "location__" + field)).filter(**{"coord__" + op: value})

    city = django_filters.CharFilter(method="destination_filter", label="Місто")
    country = django_filters.CharFilter(method="destination_filter", label="Країна")
    guests = django_filters.NumberFilter(field_name="max_guests", lookup_expr="gte", label="Мінімум гостей")
    min_price = django_filters.NumberFilter(field_name="price_per_night", lookup_expr="gte", label="Ціна від")
    max_price = django_filters.NumberFilter(field_name="price_per_night", lookup_expr="lte", label="Ціна до")
    property_type = django_filters.ChoiceFilter(choices=Property.PropertyType.choices, label="Тип житла")
    amenities = AmenityListFilter(method="with_amenities", label="ID зручностей")

    def with_amenities(self, qs, name, value):
        # Each selected amenity is required, even when there are several.
        for amenity in set(value):
            qs = qs.filter(amenities__id=amenity)
        return qs

    has_3d = django_filters.BooleanFilter(method="filter_has_3d", label="Лише з 3D туром")

    check_in = django_filters.DateFilter(method="filter_by_dates", label="Дата заїзду (YYYY-MM-DD)")
    check_out = django_filters.DateFilter(method="filter_by_dates", label="Дата виїзду (YYYY-MM-DD)")

    class Meta:
        model = Property
        fields = [
            "city",
            "country",
            "guests",
            "min_price",
            "max_price",
            "property_type",
            "amenities",
            "has_3d",
        ]

    def filter_has_3d(self, queryset, name, value):
        if value is True:
            return queryset.filter(images_3d__isnull=False).distinct()
        if value is False:
            return queryset.filter(images_3d__isnull=True).distinct()
        return queryset

    def filter_by_dates(self, queryset, name, value):
        check_in = self.data.get("check_in")
        check_out = self.data.get("check_out")

        if not check_in or not check_out:
            return queryset

        conflict_bookings = Booking.objects.filter(
            property=OuterRef("pk"),
            status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
            check_in__lt=check_out,
            check_out__gt=check_in,
        )
        closed = ClosedPeriod.objects.filter(
            property=OuterRef("pk"), check_in__lt=check_out, check_out__gt=check_in
        )
        return queryset.filter(~Exists(conflict_bookings), ~Exists(closed))
