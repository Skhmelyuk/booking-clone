from django.core.management.base import BaseCommand
from api.models import User, Location, Amenity, Property

class Command(BaseCommand):
    help = 'Заповнення бази даних початковими даними'

    def handle(self, *args, **options):
        self.stdout.write('Заповнення тестовими даними...')

        # Створення Суперкористувача Admin
        if not User.objects.filter(email='admin@booking3d.com').exists():
            User.objects.create_superuser('admin@booking3d.com', 'admin12345', first_name='Admin', last_name='Booking')

        # Створення міст
        cities = ['Київ', 'Львів', 'Одеса', 'Яремче', 'Харків', 'Дніпро']
        for city in cities:
            Location.objects.get_or_create(city=city, country='Україна')

        # Створення зручностей
        amenities = ['Wi-Fi', 'Кондиціонер', 'Паркінг', 'Басейн', 'Кухня', 'Джакузі', 'Балкон', 'Вид на гори', '3D Тур', 'Сейф']
        for name in amenities:
            Amenity.objects.get_or_create(name=name)

        self.stdout.write(self.style.SUCCESS('Базу успішно заповнено!'))