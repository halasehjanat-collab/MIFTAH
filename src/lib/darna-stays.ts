export const STAY_DEMO_STORAGE = 'miftah-short-stay-demo-v1';
export type StayBookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';
export type StayBooking = { id: string; stayId: string; checkIn: string; checkOut: string; guests: number; status: StayBookingStatus; createdAt: string; demo: true };
export type StayDemoState = { bookings: StayBooking[] };
export type DemoStay = { id: string; title: string; neighborhood: string; image: string; pricePerNight: number; maxGuests: number; amenities: string[]; demo: true };
export const stays: DemoStay[] = [{ id: 'stay-jerusalem-01', title: 'Illustrative furnished city apartment', neighborhood: 'Jerusalem · area not verified', image: '/images/home-apartment-05.jpg', pricePerNight: 320, maxGuests: 3, amenities: ['Furnished', 'Air conditioning', 'Kitchen'] , demo: true }];
export const emptyStayDemoState = (): StayDemoState => ({ bookings: [] });

export function loadStayDemoState(storage?: Storage): StayDemoState {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    const value = target?.getItem(STAY_DEMO_STORAGE);
    if (!value) return emptyStayDemoState();
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as StayDemoState).bookings)
      && (parsed as StayDemoState).bookings.every(booking => booking?.demo === true && typeof booking.id === 'string' && typeof booking.stayId === 'string')) return parsed as StayDemoState;
  } catch { /* Local demo bookings are optional. */ }
  return emptyStayDemoState();
}

export function saveStayDemoState(state: StayDemoState, storage?: Storage): void {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try { target?.setItem(STAY_DEMO_STORAGE, JSON.stringify(state)); } catch { /* Keep this session functional without storage. */ }
}

export function requestStayBooking(stayId: string, checkIn: string, checkOut: string, guests: number, state = loadStayDemoState(), now = new Date()): { ok: true; state: StayDemoState; booking: StayBooking } | { ok: false; reason: 'dates' | 'unavailable' } {
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  if (!checkIn || !checkOut || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start < today || end <= start || !Number.isInteger(guests) || guests < 1 || guests > (stays.find(stay => stay.id === stayId)?.maxGuests ?? 0)) return { ok: false, reason: 'dates' };
  const overlaps = state.bookings.some(booking => booking.stayId === stayId && ['pending', 'confirmed'].includes(booking.status) && checkIn < booking.checkOut && checkOut > booking.checkIn);
  if (overlaps) return { ok: false, reason: 'unavailable' };
  const booking: StayBooking = { id: `stay-booking-${Date.now()}`, stayId, checkIn, checkOut, guests, status: 'pending', createdAt: now.toISOString(), demo: true };
  return { ok: true, booking, state: { ...state, bookings: [booking, ...state.bookings] } };
}

export function updateStayBooking(bookingId: string, status: StayBookingStatus, state = loadStayDemoState()): StayDemoState {
  return { ...state, bookings: state.bookings.map(booking => booking.id === bookingId ? { ...booking, status } : booking) };
}

export function countStayNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`); const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? Math.round((end - start) / 86400000) : 0;
}
