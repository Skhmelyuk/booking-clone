from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from django.conf import settings
from django.core.management.base import CommandError

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand


from apps.bookings.models import Booking
from apps.properties.models import Amenity, Location, Property, Property3DImage, PropertyImage
from apps.reviews.models import Favorite, Review, recalculate_property_rating

User = get_user_model()


DEMO = Path(settings.BASE_DIR) / "demo"


class Command(BaseCommand):
    help = "Наповнює базу даних тестовими акаунтами, містами, зручностями, 12 помешканнями та 3D-рендерами"

    def handle(self, *args, **options):
        if not settings.DEMO_MODE:
            raise CommandError("Enable DEMO_MODE only for an isolated demonstration.")
        if Property.objects.exists():
            self.stdout.write("Database already populated. Demo data skipped.")
            return
        self.stdout.write("Початок наповнення бази даних Booking 3D...")

        # 1. Тестові користувачі
        admin, created = User.objects.get_or_create(
            email="admin@booking3d.com",
            defaults={
                "username": "admin",
                "first_name": "Адміністратор",
                "last_name": "Системи",
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created:
            admin.set_password("admin12345")
        admin.save()

        owner, created = User.objects.get_or_create(
            email="owner@booking3d.com",
            defaults={
                "username": "owner",
                "first_name": "Олена",
                "last_name": "Петренко",
                "phone": "+380671112233",
                "role": User.Role.OWNER,
            },
        )
        if created:
            owner.set_password("owner12345")
        owner.save()

        demo_user, created = User.objects.get_or_create(
            email="user@booking3d.com",
            defaults={
                "username": "user",
                "first_name": "Тарас",
                "last_name": "Шевченко",
                "phone": "+380931234567",
                "role": User.Role.USER,
            },
        )
        if created:
            demo_user.set_password("user12345")
        demo_user.save()

        guest_user, created = User.objects.get_or_create(
            email="guest@booking3d.com",
            defaults={
                "username": "guest",
                "first_name": "Марія",
                "last_name": "Коваленко",
                "phone": "+380509876543",
                "role": User.Role.USER,
            },
        )
        if created:
            guest_user.set_password("guest12345")
        guest_user.save()

        # 2. Локації (6 міст)
        locations_spec = [
            ("Київ", "Україна", Decimal("50.450100"), Decimal("30.523400")),
            ("Львів", "Україна", Decimal("49.842900"), Decimal("24.031100")),
            ("Одеса", "Україна", Decimal("46.482500"), Decimal("30.723300")),
            ("Буковель", "Україна", Decimal("48.354100"), Decimal("24.412800")),
            ("Варшава", "Польща", Decimal("52.229700"), Decimal("21.012200")),
            ("Барселона", "Іспанія", Decimal("41.387400"), Decimal("2.168600")),
        ]
        locations = {}
        for city, country, lat, lon in locations_spec:
            loc, _ = Location.objects.get_or_create(
                city=city,
                country=country,
                defaults={"latitude": lat, "longitude": lon},
            )
            locations[city] = loc

        # 3. Зручності (10 позицій)
        amenities_spec = [
            ("Wi-Fi", "Wifi", "Connectivity"),
            ("Сніданок", "Coffee", "Food"),
            ("Кондиціонер", "Wind", "Comfort"),
            ("Кухня", "Utensils", "Kitchen"),
            ("Паркінг", "Car", "Parking"),
            ("3D Тур інтер'єру", "Box", "Visual"),
            ("Тераса / Балкон", "Sun", "Outdoor"),
            ("Басейн", "Waves", "Wellness"),
            ("Пральна машина", "Shirt", "Appliances"),
            ("Можна з тваринами", "PawPrint", "Rules"),
            ("Робоче місце", "Laptop", "Work"),
        ]
        amenities = {}
        for name, icon_name, category in amenities_spec:
            amenity, _ = Amenity.objects.get_or_create(
                name=name,
                defaults={"icon_name": icon_name, "category": category},
            )
            amenities[name] = amenity

        # 4. 12 об'єктів житла (5 із 3D-турами, інші — стандартні фото)
        properties_spec = [
            {
                "title": "Сучасна 3D Studio в центрі Львова",
                "city": "Львів",
                "address": "площа Ринок, 10",
                "property_type": Property.PropertyType.STUDIO,
                "price_per_night": Decimal("1800.00"),
                "cleaning_fee": Decimal("400.00"),
                "max_guests": 2,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Світла дизайнерська студія з реалістичною 3D-візуалізацією у самому серці Львова.",
                "has_3d": True,
                "amenities": ["Wi-Fi", "Кондиціонер", "Кухня", "3D Тур інтер'єру", "Робоче місце"],
            },
            {
                "title": "Панорамний люкс з терасою біля Хрещатика",
                "city": "Київ",
                "address": "вул. Хрещатик, 22",
                "property_type": Property.PropertyType.HOTEL,
                "price_per_night": Decimal("3200.00"),
                "cleaning_fee": Decimal("550.00"),
                "max_guests": 4,
                "bedrooms_count": 2,
                "bathrooms_count": 2,
                "description": "Елітні панорамні апартаменти з 3D-туром по вітальні та спальні.",
                "has_3d": True,
                "amenities": [
                    "Wi-Fi",
                    "Кондиціонер",
                    "Кухня",
                    "Паркінг",
                    "3D Тур інтер'єру",
                    "Тераса / Балкон",
                ],
            },
            {
                "title": "Морські апартаменти Arcadia 3D View",
                "city": "Одеса",
                "address": "Аркадійська алея, 7",
                "property_type": Property.PropertyType.APARTMENT,
                "price_per_night": Decimal("2400.00"),
                "cleaning_fee": Decimal("450.00"),
                "max_guests": 4,
                "bedrooms_count": 2,
                "bathrooms_count": 1,
                "description": "Свіжий морський бриз, панорамні вікна та інтерактивний 3D-огляд кімнат.",
                "has_3d": True,
                "amenities": [
                    "Wi-Fi",
                    "Кондиціонер",
                    "Кухня",
                    "3D Тур інтер'єру",
                    "Тераса / Балкон",
                    "Басейн",
                ],
            },
            {
                "title": "Гірське шале Bukovel Pine 3D",
                "city": "Буковель",
                "address": "урочище Вишні, 15",
                "property_type": Property.PropertyType.VILLA,
                "price_per_night": Decimal("4900.00"),
                "cleaning_fee": Decimal("800.00"),
                "max_guests": 6,
                "bedrooms_count": 3,
                "bathrooms_count": 2,
                "description": "Дерев’яна вілла в Карпатах з каміном, сауною та деталізованими 3D-рендерами інтер’єру.",
                "has_3d": True,
                "amenities": [
                    "Wi-Fi",
                    "Кухня",
                    "Паркінг",
                    "3D Тур інтер'єру",
                    "Тераса / Балкон",
                    "Можна з тваринами",
                ],
            },
            {
                "title": "Warsaw Sky Loft з 3D-туром",
                "city": "Варшава",
                "address": "ul. Mokotowska, 48",
                "property_type": Property.PropertyType.APARTMENT,
                "price_per_night": Decimal("2950.00"),
                "cleaning_fee": Decimal("500.00"),
                "max_guests": 3,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Мінімалістичний лофт у центрі Варшави з авторським інтер’єром.",
                "has_3d": True,
                "amenities": [
                    "Wi-Fi",
                    "Кондиціонер",
                    "Кухня",
                    "3D Тур інтер'єру",
                    "Робоче місце",
                    "Пральна машина",
                ],
            },
            {
                "title": "Mediterranean Terrace Apartment",
                "city": "Барселона",
                "address": "Carrer de Mallorca, 214",
                "property_type": Property.PropertyType.APARTMENT,
                "price_per_night": Decimal("4100.00"),
                "cleaning_fee": Decimal("650.00"),
                "max_guests": 4,
                "bedrooms_count": 2,
                "bathrooms_count": 2,
                "description": "Сонячні апартаменти в районі Ешампле з власною терасою для сніданків.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кондиціонер", "Кухня", "Тераса / Балкон", "Пральна машина"],
            },
            {
                "title": "Затишні апартаменти на Подолі",
                "city": "Київ",
                "address": "вул. Сагайдачного, 18",
                "property_type": Property.PropertyType.APARTMENT,
                "price_per_night": Decimal("1950.00"),
                "cleaning_fee": Decimal("350.00"),
                "max_guests": 3,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Стильна квартира в історичному центрі Києва поруч із набережною та кав’ярнями.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кондиціонер", "Кухня", "Пральна машина", "Робоче місце"],
            },
            {
                "title": "Історичний готель Лева у Львові",
                "city": "Львів",
                "address": "проспект Свободи, 29",
                "property_type": Property.PropertyType.HOTEL,
                "price_per_night": Decimal("2150.00"),
                "cleaning_fee": Decimal("0.00"),
                "max_guests": 2,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Класичний бутік-готель поруч із Львівською оперою, сніданок включено у вартість.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кондиціонер", "Паркінг"],
            },
            {
                "title": "Французький бульвар: Студія біля моря",
                "city": "Одеса",
                "address": "Французький бульвар, 60",
                "property_type": Property.PropertyType.STUDIO,
                "price_per_night": Decimal("1550.00"),
                "cleaning_fee": Decimal("300.00"),
                "max_guests": 2,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Компактна студія за 5 хвилин пішки від пляжу, ідеально для вікенду удвох.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кондиціонер", "Кухня", "Можна з тваринами"],
            },
            {
                "title": "Карпатський котедж біля витягу R1",
                "city": "Буковель",
                "address": "вул. Карпатська, 44",
                "property_type": Property.PropertyType.VILLA,
                "price_per_night": Decimal("5600.00"),
                "cleaning_fee": Decimal("900.00"),
                "max_guests": 8,
                "bedrooms_count": 4,
                "bathrooms_count": 3,
                "description": "Великий котедж для компанії друзів або родини з терасою та зоною барбекю.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кухня", "Паркінг", "Тераса / Балкон", "Можна з тваринами"],
            },
            {
                "title": "Old Town Boutique Studio Warsaw",
                "city": "Варшава",
                "address": "ul. Piwna, 12",
                "property_type": Property.PropertyType.STUDIO,
                "price_per_night": Decimal("2250.00"),
                "cleaning_fee": Decimal("350.00"),
                "max_guests": 2,
                "bedrooms_count": 1,
                "bathrooms_count": 1,
                "description": "Тиха студія у Старому місті Варшави зі зручним робочим місцем.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кухня", "Робоче місце", "Пральна машина"],
            },
            {
                "title": "Villa Barceloneta Pool & Spa",
                "city": "Барселона",
                "address": "Passeig Marítim, 19",
                "property_type": Property.PropertyType.VILLA,
                "price_per_night": Decimal("6400.00"),
                "cleaning_fee": Decimal("950.00"),
                "max_guests": 6,
                "bedrooms_count": 3,
                "bathrooms_count": 3,
                "description": "Приватна вілла біля узбережжя з власним басейном і лаунж-зоною.",
                "has_3d": False,
                "amenities": ["Wi-Fi", "Кондиціонер", "Кухня", "Паркінг", "Басейн", "Тераса / Балкон"],
            },
        ]

        created_properties = []
        for idx, spec in enumerate(properties_spec, start=1):
            prop, _ = Property.objects.get_or_create(
                title=spec["title"],
                owner=owner,
                defaults={
                    "location": locations[spec["city"]],
                    "latitude": locations[spec["city"]].latitude + Decimal(idx % 4) * Decimal("0.004"),
                    "longitude": locations[spec["city"]].longitude + Decimal(idx % 5) * Decimal("0.005"),
                    "house_rules": "Заїзд з 14:00 · Виїзд до 11:00 · Без куріння",
                    "address": spec["address"],
                    "property_type": spec["property_type"],
                    "price_per_night": spec["price_per_night"],
                    "cleaning_fee": spec["cleaning_fee"],
                    "max_guests": spec["max_guests"],
                    "bedrooms_count": spec["bedrooms_count"],
                    "bathrooms_count": spec["bathrooms_count"],
                    "description": spec["description"],
                    "rating_avg": Decimal("0.00"),
                    "reviews_count": 0,
                    "is_active": True,
                },
            )
            prop.amenities.set([amenities[name] for name in spec["amenities"]])

            if spec["property_type"] == "HOTEL":
                prop.amenities.add(amenities["Сніданок"])
            theme = (idx - 1) % 6

            def content(frame):
                return ContentFile((DEMO / f"room-{theme}-{frame}.webp").read_bytes())

            for frame in [0, 2]:
                photo = PropertyImage(
                    property=prop, is_cover=frame == (2 if idx % 2 == 0 else 0), display_order=frame
                )
                photo.image.save(f"prop_{idx}_{frame}.webp", content(frame))
            if spec["has_3d"]:
                for frame in range(6 if idx == 1 else 4):
                    bedroom = frame in (2, 3, 5)
                    target = "LIVING_ROOM" if bedroom else "BEDROOM"
                    render = Property3DImage(
                        property=prop,
                        room_type="BEDROOM" if bedroom else "LIVING_ROOM",
                        render_engine="Three.js · Demo",
                        camera_angle="360°" if frame >= 4 else f"0{1 + frame % 2}",
                        display_order=frame,
                        is_360_panorama=frame >= 4,
                        hotspots=[
                            dict(
                                yaw=25,
                                pitch=-5,
                                target_room_type=target,
                                label="Вітальня" if bedroom else "Спальня",
                            )
                        ]
                        if frame >= 4
                        else [],
                    )
                    render.image.save(f"prop_{idx}_3d_{frame}.webp", content(frame))

            created_properties.append(prop)

        # 5. Демо-бронювання, обране та відгуки
        if created_properties:
            first_prop = created_properties[0]
            second_prop = created_properties[1]

            if not Booking.objects.filter(user=demo_user).exists():
                Booking.objects.create(
                    user=demo_user,
                    property=first_prop,
                    check_in=date.today() + timedelta(days=14),
                    check_out=date.today() + timedelta(days=17),
                    guests_count=2,
                    nights_count=3,
                    total_price=(3 * first_prop.price_per_night) + first_prop.cleaning_fee,
                    status=Booking.Status.CONFIRMED,
                    payment_status="PAID_MOCK",
                    guest_name="Тарас Шевченко",
                    guest_email=demo_user.email,
                )
                Booking.objects.create(
                    user=demo_user,
                    property=second_prop,
                    check_in=date.today() - timedelta(days=12),
                    check_out=date.today() - timedelta(days=9),
                    guests_count=2,
                    nights_count=3,
                    total_price=(3 * second_prop.price_per_night) + second_prop.cleaning_fee,
                    status=Booking.Status.COMPLETED,
                    payment_status="PAID_MOCK",
                    guest_name="Тарас Шевченко",
                    guest_email=demo_user.email,
                )

            Favorite.objects.get_or_create(user=demo_user, property=first_prop)
            Favorite.objects.get_or_create(user=demo_user, property=second_prop)

            for prop in created_properties[:6]:
                if not Review.objects.filter(property=prop).exists():
                    stay = Booking.objects.create(
                        user=guest_user,
                        property=prop,
                        status="COMPLETED",
                        check_in=date.today() - timedelta(days=24),
                        check_out=date.today() - timedelta(days=21),
                        nights_count=3,
                        total_price=3 * prop.price_per_night + prop.cleaning_fee,
                    )
                    Review.objects.create(
                        booking=stay,
                        is_verified_stay=True,
                        user=guest_user,
                        property=prop,
                        rating=10 if prop == first_prop else 9 if prop.images_3d.exists() else 8,
                        comment="Дуже сподобалось! 3D-тур повністю відповідає реальному інтер’єру, чисто й зручно."
                        if prop.images_3d.exists()
                        else "Чудове розташування, привітний господар та чистий номер.",
                    )
                recalculate_property_rating(prop)

        self.stdout.write(
            self.style.SUCCESS(
                f"Базу успішно наповнено! Локацій: {Location.objects.count()}, "
                f"Зручностей: {Amenity.objects.count()}, "
                f"Помешкань: {Property.objects.count()}, "
                f"3D-рендерів: {Property3DImage.objects.count()}."
            )
        )
