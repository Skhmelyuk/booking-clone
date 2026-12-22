from datetime import date, timedelta
from decimal import Decimal
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from PIL import Image, ImageDraw

from apps.bookings.models import Booking
from apps.properties.models import Amenity, Location, Property, Property3DImage, PropertyImage
from apps.reviews.models import Favorite, Review, recalculate_property_rating

User = get_user_model()


def _generate_webp_bytes(
    title: str,
    subtitle: str,
    bg_top: tuple[int, int, int],
    bg_bottom: tuple[int, int, int],
    accent: tuple[int, int, int],
    is_3d: bool = False,
) -> bytes:
    """Генерує стиснене WebP-зображення інтер'єру для демо-каталогу."""
    width, height = 1280, 720
    img = Image.new('RGB', (width, height))
    draw = ImageDraw.Draw(img)

    for y in range(height):
        t = y / height
        r = int(bg_top[0] * (1 - t) + bg_bottom[0] * t)
        g = int(bg_top[1] * (1 - t) + bg_bottom[1] * t)
        b = int(bg_top[2] * (1 - t) + bg_bottom[2] * t)
        draw.line([(0, y), (width, y)], fill=(r, g, b))

    # Імітація перспективи кімнати / вікна та меблів
    floor_y = int(height * 0.65)
    draw.polygon([(0, floor_y), (width, floor_y), (width, height), (0, height)], fill=(232, 224, 212))
    draw.line([(0, floor_y), (width, floor_y)], fill=(180, 170, 155), width=3)

    # Перспективні лінії
    for x in range(80, width, 160):
        draw.line([(x, floor_y), (int(width / 2 + (x - width / 2) * 1.9), height)], fill=(210, 200, 188), width=2)

    # Світле вікно з видом
    draw.rectangle([120, 110, 520, 420], fill=(224, 240, 255), outline=(255, 255, 255), width=6)
    draw.line([(320, 110), (320, 420)], fill=(255, 255, 255), width=5)
    draw.line([(120, 265), (520, 265)], fill=(255, 255, 255), width=5)

    # Блок інтер'єрного меблювання
    draw.rounded_rectangle([620, 330, 1140, 510], radius=24, fill=accent, outline=(255, 255, 255), width=3)
    draw.rounded_rectangle([650, 285, 1110, 360], radius=16, fill=(245, 245, 248))

    if is_3d:
        # Бейдж 3D Render
        draw.rounded_rectangle([40, 36, 360, 86], radius=14, fill=(0, 53, 128))
        draw.text((62, 53), '3D RENDER • AUTODESK 3DS MAX', fill=(254, 187, 2))

    # Нижня інформаційна плашка
    draw.rectangle([0, height - 92, width, height], fill=(17, 24, 39))
    draw.text((40, height - 68), title[:64], fill=(255, 255, 255))
    draw.text((40, height - 40), subtitle[:80], fill=(203, 213, 225))

    buf = BytesIO()
    img.save(buf, format='WEBP', quality=85)
    return buf.getvalue()


class Command(BaseCommand):
    help = 'Наповнює базу даних тестовими акаунтами, містами, зручностями, 12 помешканнями та 3D-рендерами'

    def handle(self, *args, **options):
        self.stdout.write('Початок наповнення бази даних Booking 3D...')

        # 1. Тестові користувачі
        admin, _ = User.objects.get_or_create(
            email='admin@booking3d.com',
            defaults={
                'username': 'admin',
                'first_name': 'Адміністратор',
                'last_name': 'Системи',
                'role': User.Role.ADMIN,
                'is_staff': True,
                'is_superuser': True,
            },
        )
        admin.set_password('admin12345')
        admin.save()

        owner, _ = User.objects.get_or_create(
            email='owner@booking3d.com',
            defaults={
                'username': 'owner',
                'first_name': 'Олена',
                'last_name': 'Петренко',
                'phone': '+380671112233',
                'role': User.Role.OWNER,
            },
        )
        owner.set_password('owner12345')
        owner.save()

        demo_user, _ = User.objects.get_or_create(
            email='user@booking3d.com',
            defaults={
                'username': 'user',
                'first_name': 'Тарас',
                'last_name': 'Шевченко',
                'phone': '+380931234567',
                'role': User.Role.USER,
            },
        )
        demo_user.set_password('user12345')
        demo_user.save()

        guest_user, _ = User.objects.get_or_create(
            email='guest@booking3d.com',
            defaults={
                'username': 'guest',
                'first_name': 'Марія',
                'last_name': 'Коваленко',
                'phone': '+380509876543',
                'role': User.Role.USER,
            },
        )
        guest_user.set_password('guest12345')
        guest_user.save()

        # 2. Локації (6 міст)
        locations_spec = [
            ('Київ', 'Україна', Decimal('50.450100'), Decimal('30.523400')),
            ('Львів', 'Україна', Decimal('49.842900'), Decimal('24.031100')),
            ('Одеса', 'Україна', Decimal('46.482500'), Decimal('30.723300')),
            ('Буковель', 'Україна', Decimal('48.354100'), Decimal('24.412800')),
            ('Варшава', 'Польща', Decimal('52.229700'), Decimal('21.012200')),
            ('Барселона', 'Іспанія', Decimal('41.387400'), Decimal('2.168600')),
        ]
        locations = {}
        for city, country, lat, lon in locations_spec:
            loc, _ = Location.objects.get_or_create(
                city=city,
                country=country,
                defaults={'latitude': lat, 'longitude': lon},
            )
            locations[city] = loc

        # 3. Зручності (10 позицій)
        amenities_spec = [
            ('Wi-Fi', 'Wifi', 'Connectivity'),
            ('Кондиціонер', 'Wind', 'Comfort'),
            ('Кухня', 'Utensils', 'Kitchen'),
            ('Паркінг', 'Car', 'Parking'),
            ("3D Тур інтер'єру", 'Box', 'Visual'),
            ('Тераса / Балкон', 'Sun', 'Outdoor'),
            ('Басейн', 'Waves', 'Wellness'),
            ('Пральна машина', 'Shirt', 'Appliances'),
            ('Можна з тваринами', 'PawPrint', 'Rules'),
            ('Робоче місце', 'Laptop', 'Work'),
        ]
        amenities = {}
        for name, icon_name, category in amenities_spec:
            amenity, _ = Amenity.objects.get_or_create(
                name=name,
                defaults={'icon_name': icon_name, 'category': category},
            )
            amenities[name] = amenity

        # 4. 12 об'єктів житла (5 із 3D-турами, інші — стандартні фото)
        properties_spec = [
            {
                'title': 'Сучасна 3D Studio в центрі Львова',
                'city': 'Львів',
                'address': 'площа Ринок, 10',
                'property_type': Property.PropertyType.STUDIO,
                'price_per_night': Decimal('1800.00'),
                'cleaning_fee': Decimal('400.00'),
                'max_guests': 2,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Світла дизайнерська студія з реалістичною 3D-візуалізацією у самому серці Львова.',
                'has_3d': True,
                'palette': ((28, 63, 112), (76, 114, 168), (214, 165, 84)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', "3D Тур інтер'єру", 'Робоче місце'],
            },
            {
                'title': 'Панорамний люкс з терасою біля Хрещатика',
                'city': 'Київ',
                'address': 'вул. Хрещатик, 22',
                'property_type': Property.PropertyType.HOTEL,
                'price_per_night': Decimal('3200.00'),
                'cleaning_fee': Decimal('550.00'),
                'max_guests': 4,
                'bedrooms_count': 2,
                'bathrooms_count': 2,
                'description': 'Елітні панорамні апартаменти з 3D-туром по вітальні, спальні, кухні та ванній.',
                'has_3d': True,
                'palette': ((18, 43, 82), (62, 92, 134), (176, 128, 72)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Паркінг', "3D Тур інтер'єру", 'Тераса / Балкон'],
            },
            {
                'title': 'Морські апартаменти Arcadia 3D View',
                'city': 'Одеса',
                'address': 'Аркадійська алея, 7',
                'property_type': Property.PropertyType.APARTMENT,
                'price_per_night': Decimal('2400.00'),
                'cleaning_fee': Decimal('450.00'),
                'max_guests': 4,
                'bedrooms_count': 2,
                'bathrooms_count': 1,
                'description': 'Свіжий морський бриз, панорамні вікна та інтерактивний 3D-огляд усіх кімнат.',
                'has_3d': True,
                'palette': ((14, 84, 120), (88, 156, 186), (235, 190, 92)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', "3D Тур інтер'єру", 'Тераса / Балкон', 'Басейн'],
            },
            {
                'title': 'Гірське шале Bukovel Pine 3D',
                'city': 'Буковель',
                'address': 'урочище Вишні, 15',
                'property_type': Property.PropertyType.VILLA,
                'price_per_night': Decimal('4900.00'),
                'cleaning_fee': Decimal('800.00'),
                'max_guests': 6,
                'bedrooms_count': 3,
                'bathrooms_count': 2,
                'description': 'Дерев’яна вілла в Карпатах з каміном, сауною та деталізованими 3D-рендерами Corona.',
                'has_3d': True,
                'palette': ((34, 62, 48), (82, 118, 92), (168, 108, 56)),
                'amenities': ['Wi-Fi', 'Кухня', 'Паркінг', "3D Тур інтер'єру", 'Тераса / Балкон', 'Можна з тваринами'],
            },
            {
                'title': 'Warsaw Sky Loft з 3D-туром',
                'city': 'Варшава',
                'address': 'ul. Mokotowska, 48',
                'property_type': Property.PropertyType.APARTMENT,
                'price_per_night': Decimal('2950.00'),
                'cleaning_fee': Decimal('500.00'),
                'max_guests': 3,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Мінімалістичний лофт у центрі Варшави з авторським інтер’єром у 3ds Max.',
                'has_3d': True,
                'palette': ((45, 52, 74), (105, 115, 145), (210, 146, 68)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', "3D Тур інтер'єру", 'Робоче місце', 'Пральна машина'],
            },
            {
                'title': 'Mediterranean Terrace Apartment',
                'city': 'Барселона',
                'address': 'Carrer de Mallorca, 214',
                'property_type': Property.PropertyType.APARTMENT,
                'price_per_night': Decimal('4100.00'),
                'cleaning_fee': Decimal('650.00'),
                'max_guests': 4,
                'bedrooms_count': 2,
                'bathrooms_count': 2,
                'description': 'Сонячні апартаменти в районі Ешампле з власною терасою для сніданків.',
                'has_3d': False,
                'palette': ((168, 92, 52), (222, 162, 98), (38, 98, 146)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Тераса / Балкон', 'Пральна машина'],
            },
            {
                'title': 'Затишні апартаменти на Подолі',
                'city': 'Київ',
                'address': 'вул. Сагайдачного, 18',
                'property_type': Property.PropertyType.APARTMENT,
                'price_per_night': Decimal('1950.00'),
                'cleaning_fee': Decimal('350.00'),
                'max_guests': 3,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Стильна квартира в історичному центрі Києва поруч із набережною та кав’ярнями.',
                'has_3d': False,
                'palette': ((54, 72, 98), (118, 138, 162), (192, 148, 92)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Пральна машина', 'Робоче місце'],
            },
            {
                'title': 'Історичний готель Лева у Львові',
                'city': 'Львів',
                'address': 'проспект Свободи, 29',
                'property_type': Property.PropertyType.HOTEL,
                'price_per_night': Decimal('2150.00'),
                'cleaning_fee': Decimal('0.00'),
                'max_guests': 2,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Класичний бутік-готель поруч із Львівською оперою, сніданок включено у вартість.',
                'has_3d': False,
                'palette': ((86, 46, 52), (154, 98, 92), (218, 182, 118)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Паркінг'],
            },
            {
                'title': 'Французький бульвар: Студія біля моря',
                'city': 'Одеса',
                'address': 'Французький бульвар, 60',
                'property_type': Property.PropertyType.STUDIO,
                'price_per_night': Decimal('1550.00'),
                'cleaning_fee': Decimal('300.00'),
                'max_guests': 2,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Компактна студія за 5 хвилин пішки від пляжу, ідеально для вікенду удвох.',
                'has_3d': False,
                'palette': ((24, 108, 138), (98, 174, 198), (225, 176, 86)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Можна з тваринами'],
            },
            {
                'title': 'Карпатський котедж біля витягу R1',
                'city': 'Буковель',
                'address': 'вул. Карпатська, 44',
                'property_type': Property.PropertyType.VILLA,
                'price_per_night': Decimal('5600.00'),
                'cleaning_fee': Decimal('900.00'),
                'max_guests': 8,
                'bedrooms_count': 4,
                'bathrooms_count': 3,
                'description': 'Великий котедж для компанії друзів або родини з терасою та зоною барбекю.',
                'has_3d': False,
                'palette': ((48, 68, 52), (110, 132, 98), (186, 130, 74)),
                'amenities': ['Wi-Fi', 'Кухня', 'Паркінг', 'Тераса / Балкон', 'Можна з тваринами'],
            },
            {
                'title': 'Old Town Boutique Studio Warsaw',
                'city': 'Варшава',
                'address': 'ul. Piwna, 12',
                'property_type': Property.PropertyType.STUDIO,
                'price_per_night': Decimal('2250.00'),
                'cleaning_fee': Decimal('350.00'),
                'max_guests': 2,
                'bedrooms_count': 1,
                'bathrooms_count': 1,
                'description': 'Тиха студія у Старому місті Варшави зі зручним робочим місцем.',
                'has_3d': False,
                'palette': ((68, 58, 86), (126, 114, 148), (212, 168, 92)),
                'amenities': ['Wi-Fi', 'Кухня', 'Робоче місце', 'Пральна машина'],
            },
            {
                'title': 'Villa Barceloneta Pool & Spa',
                'city': 'Барселона',
                'address': 'Passeig Marítim, 19',
                'property_type': Property.PropertyType.VILLA,
                'price_per_night': Decimal('6400.00'),
                'cleaning_fee': Decimal('950.00'),
                'max_guests': 6,
                'bedrooms_count': 3,
                'bathrooms_count': 3,
                'description': 'Приватна вілла біля узбережжя з власним басейном і лаунж-зоною.',
                'has_3d': False,
                'palette': ((16, 98, 146), (82, 168, 212), (242, 196, 84)),
                'amenities': ['Wi-Fi', 'Кондиціонер', 'Кухня', 'Паркінг', 'Басейн', 'Тераса / Балкон'],
            },
        ]

        rooms_3d_spec = [
            (Property3DImage.RoomType.LIVING_ROOM, 'Панорама вітальні', 'Corona', ((32, 74, 128), (82, 124, 176), (214, 168, 88))),
            (Property3DImage.RoomType.LIVING_ROOM, 'Вид від входу', 'Corona', ((42, 82, 134), (96, 138, 188), (196, 152, 78))),
            (Property3DImage.RoomType.BEDROOM, 'Панорама спальні', 'Corona', ((58, 52, 92), (112, 102, 148), (218, 176, 112))),
            (Property3DImage.RoomType.BEDROOM, 'Кутова перспектива', 'V-Ray', ((48, 62, 98), (104, 118, 156), (202, 162, 98))),
            (Property3DImage.RoomType.KITCHEN, 'Острів та обідня зона', 'Corona', ((48, 86, 78), (98, 142, 132), (224, 184, 104))),
            (Property3DImage.RoomType.BATHROOM, 'Ванна кімната і дзеркало', 'V-Ray', ((38, 92, 112), (96, 154, 172), (228, 224, 212))),
        ]

        created_properties = []
        for idx, spec in enumerate(properties_spec, start=1):
            prop, _ = Property.objects.get_or_create(
                title=spec['title'],
                owner=owner,
                defaults={
                    'location': locations[spec['city']],
                    'address': spec['address'],
                    'property_type': spec['property_type'],
                    'price_per_night': spec['price_per_night'],
                    'cleaning_fee': spec['cleaning_fee'],
                    'max_guests': spec['max_guests'],
                    'bedrooms_count': spec['bedrooms_count'],
                    'bathrooms_count': spec['bathrooms_count'],
                    'description': spec['description'],
                    'rating_avg': Decimal('9.40') if spec['has_3d'] else Decimal('8.80'),
                    'reviews_count': 1,
                    'is_active': True,
                },
            )
            prop.amenities.set([amenities[name] for name in spec['amenities']])

            if not prop.images.exists():
                bg_top, bg_bot, accent = spec['palette']
                cover_bytes = _generate_webp_bytes(
                    title=prop.title,
                    subtitle=f"{spec['city']} • {spec['address']} • {spec['price_per_night']} UAH/night",
                    bg_top=bg_top,
                    bg_bottom=bg_bot,
                    accent=accent,
                    is_3d=spec['has_3d'],
                )
                cover = PropertyImage(property=prop, is_cover=True, display_order=0)
                cover.image.save(f'prop_{idx}_cover.webp', ContentFile(cover_bytes), save=True)

            if spec['has_3d'] and not prop.images_3d.exists():
                for order, (room_type, angle, engine, r_palette) in enumerate(rooms_3d_spec):
                    r_bytes = _generate_webp_bytes(
                        title=f'{prop.title} — {room_type}',
                        subtitle=f'Camera: {angle} | Engine: {engine}',
                        bg_top=r_palette[0],
                        bg_bottom=r_palette[1],
                        accent=r_palette[2],
                        is_3d=True,
                    )
                    render = Property3DImage(
                        property=prop,
                        room_type=room_type,
                        camera_angle=angle,
                        render_engine=engine,
                        display_order=order,
                    )
                    render.image.save(f'prop_{idx}_3d_{order}.webp', ContentFile(r_bytes), save=True)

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
                    payment_status='PAID_MOCK',
                    guest_name='Тарас Шевченко',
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
                    payment_status='PAID_MOCK',
                    guest_name='Тарас Шевченко',
                    guest_email=demo_user.email,
                )

            Favorite.objects.get_or_create(user=demo_user, property=first_prop)
            Favorite.objects.get_or_create(user=demo_user, property=second_prop)

            for prop in created_properties[:6]:
                if not Review.objects.filter(property=prop).exists():
                    Review.objects.create(
                        user=guest_user,
                        property=prop,
                        rating=9 if prop.images_3d.exists() else 8,
                        comment='Дуже сподобалось! 3D-тур повністю відповідає реальному інтер’єру, чисто й зручно.'
                        if prop.images_3d.exists()
                        else 'Чудове розташування, привітний господар та чистий номер.',
                    )
                recalculate_property_rating(prop)

        self.stdout.write(
            self.style.SUCCESS(
                f'Базу успішно наповнено! Локацій: {Location.objects.count()}, '
                f'Зручностей: {Amenity.objects.count()}, '
                f'Помешкань: {Property.objects.count()}, '
                f'3D-рендерів: {Property3DImage.objects.count()}.'
            )
        )
