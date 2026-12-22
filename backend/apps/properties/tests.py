import shutil
import tempfile
from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from apps.bookings.models import Booking
from apps.properties.models import Amenity, Location, Property, Property3DImage

User = get_user_model()
TEMP_MEDIA = tempfile.mkdtemp()


def _make_webp_upload(name="render.webp"):
    buf = BytesIO()
    Image.new("RGB", (800, 400), color=(0, 53, 128)).save(buf, format="WEBP")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/webp")


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class PropertiesApiTests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@prop.com", username="owner_p", password="Password123!", role=User.Role.OWNER
        )
        self.guest = User.objects.create_user(
            email="guest@prop.com", username="guest_p", password="Password123!", role=User.Role.USER
        )
        self.lviv = Location.objects.create(city="Львів", country="Україна")
        self.kyiv = Location.objects.create(city="Київ", country="Україна")
        self.wifi = Amenity.objects.create(name="Wi-Fi", icon_name="Wifi")
        self.pool = Amenity.objects.create(name="Басейн", icon_name="Waves")

        self.prop_3d = Property.objects.create(
            owner=self.owner,
            location=self.lviv,
            title="3D Loft Lviv",
            description="Modern loft",
            property_type=Property.PropertyType.STUDIO,
            address="пл. Ринок, 1",
            price_per_night=Decimal("1500.00"),
            cleaning_fee=Decimal("300.00"),
            max_guests=2,
            rating_avg=Decimal("9.50"),
        )
        self.prop_3d.amenities.add(self.wifi)
        Property3DImage.objects.create(
            property=self.prop_3d,
            image=_make_webp_upload("living.webp"),
            room_type=Property3DImage.RoomType.LIVING_ROOM,
            camera_angle="Панорама",
            render_engine="Corona",
        )

        self.prop_plain = Property.objects.create(
            owner=self.owner,
            location=self.kyiv,
            title="Kyiv Villa",
            description="Big villa",
            property_type=Property.PropertyType.VILLA,
            address="Хрещатик, 10",
            price_per_night=Decimal("4500.00"),
            max_guests=6,
            rating_avg=Decimal("8.70"),
        )
        self.prop_plain.amenities.add(self.wifi, self.pool)

    def test_property_filters_and_ordering(self):
        res_city = self.client.get("/api/properties/?city=Львів")
        self.assertEqual(res_city.status_code, status.HTTP_200_OK)
        self.assertEqual(res_city.data["count"], 1)
        self.assertEqual(res_city.data["results"][0]["title"], "3D Loft Lviv")

        res_3d = self.client.get("/api/properties/?has_3d=true")
        self.assertEqual(res_3d.data["count"], 1)
        self.assertTrue(res_3d.data["results"][0]["has_3d"])

        res_price = self.client.get("/api/properties/?min_price=2000&max_price=5000")
        self.assertEqual(res_price.data["count"], 1)
        self.assertEqual(res_price.data["results"][0]["title"], "Kyiv Villa")

        res_amenity = self.client.get(f"/api/properties/?amenities={self.pool.id}")
        self.assertEqual(res_amenity.data["count"], 1)

        res_order = self.client.get("/api/properties/?ordering=price_per_night")
        self.assertEqual(res_order.data["results"][0]["title"], "3D Loft Lviv")

    def test_destination_and_multiple_amenities(self):
        url = "/api/properties/"
        self.assertEqual(self.client.get(url, {"destination": "Lviv"}).data["count"], 1)
        self.assertEqual(self.client.get(url, {"destination": "Ukraine"}).data["count"], 2)
        selected = self.client.get(url, {"amenities": f"{self.wifi.pk},{self.pool.pk}"})
        self.assertEqual(selected.data["count"], 1)
        self.assertEqual(selected.data["results"][0]["title"], "Kyiv Villa")
        self.assertEqual(self.client.get(url, {"amenities": "oops"}).status_code, 400)

    def test_bad_render_dimensions(self):
        self.client.force_authenticate(self.owner)
        url = f"/api/properties/{self.prop_3d.pk}/images-3d/"
        for size, panorama in [((640, 320), False), ((900, 600), True)]:
            buf = BytesIO()
            Image.new("RGB", size).save(buf, format="WEBP")
            response = self.client.post(
                url,
                {
                    "room_type": "BEDROOM",
                    "camera_angle": "01",
                    "is_360_panorama": panorama,
                    "image": SimpleUploadedFile("room.webp", buf.getvalue(), content_type="image/webp"),
                },
                format="multipart",
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("image", response.data)

    def test_date_availability_filter_and_calendar(self):
        in_date = date.today() + timedelta(days=10)
        out_date = date.today() + timedelta(days=14)
        Booking.objects.create(
            user=self.guest,
            property=self.prop_3d,
            check_in=in_date,
            check_out=out_date,
            guests_count=2,
            nights_count=4,
            total_price=Decimal("6300.00"),
            status=Booking.Status.CONFIRMED,
        )

        # Зайнятий об'єкт не повинен повертатися
        res_avail = self.client.get(
            f"/api/properties/?check_in={in_date + timedelta(days=1)}&check_out={out_date}"
        )
        self.assertEqual(res_avail.data["count"], 1)
        self.assertEqual(res_avail.data["results"][0]["id"], str(self.prop_plain.id))

        # Календар зайнятих дат
        res_cal = self.client.get(f"/api/properties/{self.prop_3d.id}/calendar/")
        self.assertEqual(res_cal.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_cal.data), 1)

    def test_detail_favorites_and_owner_crud_with_3d_upload(self):
        # Деталі житла з 3D
        res_detail = self.client.get(f"/api/properties/{self.prop_3d.id}/")
        self.assertEqual(res_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_detail.data["images_3d"]), 1)

        # Обране
        self.client.force_authenticate(user=self.guest)
        res_fav_add = self.client.post(f"/api/favorites/{self.prop_3d.id}/")
        self.assertEqual(res_fav_add.status_code, status.HTTP_201_CREATED)

        res_fav_list = self.client.get("/api/favorites/")
        self.assertEqual(len(res_fav_list.data), 1)

        res_fav_del = self.client.delete(f"/api/favorites/{self.prop_3d.id}/")
        self.assertEqual(res_fav_del.status_code, status.HTTP_204_NO_CONTENT)

        # Звичайний USER не має доступу до кабінету власника
        res_forbidden = self.client.get("/api/owner/properties/")
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Власник створює житло та завантажує 3D-рендер
        self.client.force_authenticate(user=self.owner)
        res_create = self.client.post(
            "/api/owner/properties/",
            {
                "location_id": str(self.lviv.id),
                "title": "New Owner Studio",
                "description": "Brand new studio",
                "property_type": "STUDIO",
                "address": "вул. Франка, 5",
                "price_per_night": "2000.00",
                "cleaning_fee": "250.00",
                "max_guests": 2,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "amenity_ids": [str(self.wifi.id)],
            },
            format="json",
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        new_id = res_create.data["id"]

        res_upload = self.client.post(
            f"/api/properties/{new_id}/images-3d/",
            {
                "image": _make_webp_upload("bed.webp"),
                "room_type": "BEDROOM",
                "camera_angle": "Панорама спальні",
                "render_engine": "Corona",
                "display_order": 1,
            },
            format="multipart",
        )
        self.assertEqual(res_upload.status_code, status.HTTP_201_CREATED)

        res_owner_list = self.client.get("/api/owner/properties/")
        self.assertEqual(len(res_owner_list.data), 3)
