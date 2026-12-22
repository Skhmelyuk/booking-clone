import api from './api';

export interface AvailabilityPayload {
  property_id: string;
  check_in: string;
  check_out: string;
  guests_count: number;
}

export interface AvailabilityResponse {
  available: boolean;
  property_id: string;
  check_in: string;
  check_out: string;
  nights_count: number;
  price_per_night: string;
  cleaning_fee: string;
  total_price: string;
  message: string;
}

export interface MockPaymentCard {
  card_number: string;
  exp_date: string;
  cvv: string;
  card_holder: string;
}

export interface CreateBookingPayload {
  property_id: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  special_requests?: string;
  payment_card: MockPaymentCard;
}

export interface CreatedBookingResponse {
  id: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  nights_count: number;
  total_price: string;
  status: string;
  payment_status: string;
  created_at: string;
}

export const bookingsApi = {
  checkAvailability: async (payload: AvailabilityPayload): Promise<AvailabilityResponse> => {
    const response = await api.post<AvailabilityResponse>('/bookings/check-availability/', payload);
    return response.data;
  },

  createBooking: async (payload: CreateBookingPayload): Promise<CreatedBookingResponse> => {
    const response = await api.post<CreatedBookingResponse>('/bookings/', payload);
    return response.data;
  },
};
