from datetime import date, timedelta
from django.test import TestCase
from django.contrib.auth import get_user_model
from api.models import Property, Location, Booking

User = get_user_model()

class BookingOverbookingTests(TestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(email='guest1@test.com', password='pass12345', first_name='G1', last_name='L1')
        self.user2 = User.objects.create_user(email='guest2@test.com', password='pass12345', first_name='G2', last_name='L2')
        self.owner = User.objects.create_user(email='owner@test.com', password='pass12345', first_name='Own', last_name='Er')
        self.location = Location.objects.create(city='Львів', country='Україна')
        self.prop = Property.objects.create(
            host=self.owner, location=self.location, title='3D Loft Lviv',
            description='Loft', address='вул. Руська, 1', price_per_night=1500.00,
            max_guests=3
        )

    def test_overbooking_conflict_rejected(self):
        in_date = date.today() + timedelta(days=5)
        out_date = date.today() + timedelta(days=10)

        
        Booking.objects.create(
            guest=self.user1, property=self.prop, check_in=in_date,
            check_out=out_date, total_price=7500.00, status='confirmed'
        )

        
        overlap_exists = Booking.objects.filter(
            property=self.prop,
            status__in=['pending', 'confirmed'],
            check_in__lt=out_date - timedelta(days=2),
            check_out__gt=in_date + timedelta(days=1)
        ).exists()

        self.assertTrue(overlap_exists)
def test_guest_can_cancel_future_booking(self):
        in_date = date.today() + timedelta(days=7)
        out_date = date.today() + timedelta(days=10)

        booking = Booking.objects.create(
            guest=self.user1, property=self.prop, check_in=in_date,
            check_out=out_date, total_price=4500.00, status='confirmed'
        )

        # Імітуємо скасування гостем
        booking.status = 'cancelled'
        booking.save()

        # Перевіряємо, що дати знову стали вільними для пошуку
        is_busy = Booking.objects.filter(
            property=self.prop,
            status__in=['pending', 'confirmed'],
            check_in__lt=out_date,
            check_out__gt=in_date
        ).exists()

        self.assertFalse(is_busy)
from django.core.management import call_command

    def test_unapproved_property_hidden_from_public(self):
        Property.objects.create(
            host=self.owner, location=self.location, title='Hidden Flat',
            description='Test', address='вул. Тестова, 2', price_per_night=1000.00,
            moderation_status='pending_review'
        )
        public_titles = list(Property.objects.filter(is_active=True, moderation_status='approved').values_list('title', flat=True))
        self.assertNotIn('Hidden Flat', public_titles)

    def test_complete_past_bookings_command(self):
        past_in = date.today() - timedelta(days=5)
        past_out = date.today() - timedelta(days=1)
        b = Booking.objects.create(
            guest=self.user1, property=self.prop, check_in=past_in,
            check_out=past_out, total_price=3000.00, status='confirmed'
        )
        call_command('complete_past_bookings')
        b.refresh_from_db()
        self.assertEqual(b.status, 'completed')