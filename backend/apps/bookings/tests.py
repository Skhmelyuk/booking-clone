from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.bookings.models import Booking
from apps.properties.models import Location, Property

User = get_user_model()


class BookingTests(APITestCase):
    def setUp(self):
        self.user1 = User.objects.create_user(
            email='guest1@test.com', username='guest1', password='Password123!'
        )
        self.user2 = User.objects.create_user(
            email='guest2@test.com', username='guest2', password='Password123!'
        )
        self.owner = User.objects.create_user(
            email='owner@test.com', username='owner', role=User.Role.OWNER, password='Password123!'
        )
        self.location = Location.objects.create(city='Львів', country='Україна')
        self.prop = Property.objects.create(
            owner=self.owner,
            location=self.location,
            title='3D Loft Lviv',
            description='Loft',
            address='вул. Руська, 1',
            price_per_night=Decimal('1500.00'),
            cleaning_fee=Decimal('300.00'),
            max_guests=3,
        )

    def test_availability_math_booking_overbooking_and_cancellation(self):
        in_date = (date.today() + timedelta(days=5)).isoformat()
        out_date = (date.today() + timedelta(days=10)).isoformat()

        # 1. Перевірка доступності та формули ціни (5 * 1500 + 300 = 7800)
        res_avail = self.client.post(
            '/api/bookings/check-availability/',
            {
                'property_id': str(self.prop.id),
                'check_in': in_date,
                'check_out': out_date,
                'guests_count': 2,
            },
            format='json',
        )
        self.assertEqual(res_avail.status_code, status.HTTP_200_OK)
        self.assertTrue(res_avail.data['available'])
        self.assertEqual(res_avail.data['nights_count'], 5)
        self.assertEqual(Decimal(res_avail.data['total_price']), Decimal('7800.00'))

        # 2. Відхилення тестової картки 0000
        self.client.force_authenticate(user=self.user1)
        res_bad_card = self.client.post(
            '/api/bookings/',
            {
                'property_id': str(self.prop.id),
                'check_in': in_date,
                'check_out': out_date,
                'guests_count': 2,
                'payment_card': {
                    'card_number': '4111222233330000',
                    'exp_date': '12/29',
                    'cvv': '123',
                    'card_holder': 'TARAS SHEVCHENKO',
                },
            },
            format='json',
        )
        self.assertEqual(res_bad_card.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Успішне бронювання
        res_create = self.client.post(
            '/api/bookings/',
            {
                'property_id': str(self.prop.id),
                'check_in': in_date,
                'check_out': out_date,
                'guests_count': 2,
                'payment_card': {
                    'card_number': '4111222233334444',
                    'exp_date': '12/29',
                    'cvv': '123',
                    'card_holder': 'TARAS SHEVCHENKO',
                },
            },
            format='json',
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_create.data['status'], Booking.Status.CONFIRMED)
        self.assertEqual(res_create.data['payment_status'], 'PAID_MOCK')
        booking_id = res_create.data['id']

        # 4. Захист від Overbooking для іншого гостя
        self.client.force_authenticate(user=self.user2)
        res_conflict = self.client.post(
            '/api/bookings/',
            {
                'property_id': str(self.prop.id),
                'check_in': (date.today() + timedelta(days=6)).isoformat(),
                'check_out': (date.today() + timedelta(days=8)).isoformat(),
                'guests_count': 1,
                'payment_card': {
                    'card_number': '5100111122223333',
                    'exp_date': '06/29',
                    'cvv': '999',
                    'card_holder': 'PETRO DOROSHENKO',
                },
            },
            format='json',
        )
        self.assertEqual(res_conflict.status_code, status.HTTP_400_BAD_REQUEST)

        # Чужий користувач не може скасувати бронювання
        res_other_cancel = self.client.patch(f'/api/bookings/my/{booking_id}/cancel/')
        self.assertEqual(res_other_cancel.status_code, status.HTTP_404_NOT_FOUND)

        # 5. Кабінет гостя + скасування броні звільняє дати
        self.client.force_authenticate(user=self.user1)
        res_my = self.client.get('/api/bookings/my/?filter=active')
        self.assertEqual(len(res_my.data), 1)

        res_cancel = self.client.patch(f'/api/bookings/my/{booking_id}/cancel/')
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cancel.data['status'], Booking.Status.CANCELLED)

        # Дати знову вільні
        res_avail_after = self.client.post(
            '/api/bookings/check-availability/',
            {
                'property_id': str(self.prop.id),
                'check_in': in_date,
                'check_out': out_date,
                'guests_count': 2,
            },
            format='json',
        )
        self.assertTrue(res_avail_after.data['available'])

        # Власник бачить бронювання в кабінеті
        self.client.force_authenticate(user=self.owner)
        res_owner_bookings = self.client.get('/api/owner/bookings/')
        self.assertEqual(res_owner_bookings.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_owner_bookings.data), 1)
