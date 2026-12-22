from datetime import date
from django.core.management.base import BaseCommand
from api.models import Booking

class Command(BaseCommand):
    help = 'Переводить підтверджені бронювання з минулою датою check_out у статус completed'

    def handle(self, *args, **options):
        updated = Booking.objects.filter(
            status='confirmed',
            check_out__lt=date.today(),
        ).update(status='completed')

        self.stdout.write(self.style.SUCCESS(f'Оновлено бронювань у completed: {updated}'))