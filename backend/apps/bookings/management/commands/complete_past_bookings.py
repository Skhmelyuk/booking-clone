from django.core.management.base import BaseCommand
from apps.bookings.services import sweep


class Command(BaseCommand):
    def handle(self, *args, **kwargs):
        completed, expired = sweep()
        self.stdout.write(f"Completed {completed}, expired {expired}")
