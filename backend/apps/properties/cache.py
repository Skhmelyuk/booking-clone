from uuid import uuid4
from hashlib import sha256
from django.core.cache import cache
from django.conf import settings
from django.db import transaction
from django.db.models.signals import post_save, post_delete, m2m_changed
from rest_framework.response import Response


def invalidate(*args, **kwargs):
    if settings.REDIS_URL:
        transaction.on_commit(lambda: cache.set("catalog-version", uuid4().hex, None))


def register():
    from .models import Property, PropertyImage, Property3DImage, ClosedPeriod, Location, Amenity
    from apps.bookings.models import Booking

    for model in [Property, PropertyImage, Property3DImage, ClosedPeriod, Location, Amenity, Booking]:
        post_save.connect(invalidate, sender=model)
        post_delete.connect(invalidate, sender=model)
    m2m_changed.connect(invalidate, sender=Property.amenities.through)


class CatalogCache:
    def list(self, request, *args, **kwargs):
        if not settings.REDIS_URL:
            return super().list(request, *args, **kwargs)
        version = cache.get_or_set("catalog-version", lambda: uuid4().hex, None)
        key = version + ":" + sha256(request.build_absolute_uri().encode()).hexdigest()
        data = cache.get(key)
        if data is not None:
            return Response(data, headers={"X-Cache": "HIT"})
        response = super().list(request, *args, **kwargs)
        if response.status_code == 200:
            cache.set(key, response.data, 60)
        response["X-Cache"] = "MISS"
        return response
