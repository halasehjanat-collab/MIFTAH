import { describe, expect, it } from 'vitest';
import { countStayNights, emptyStayDemoState, requestStayBooking } from '@/lib/darna-stays';

describe('short stay demo booking rules', () => {
  it('estimates nights and rejects overlapping pending booking dates', () => {
    const first = requestStayBooking('stay-jerusalem-01', '2027-01-10', '2027-01-13', 2, emptyStayDemoState(), new Date('2027-01-01T12:00:00Z'));
    expect(countStayNights('2027-01-10', '2027-01-13')).toBe(3);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(requestStayBooking('stay-jerusalem-01', '2027-01-12', '2027-01-14', 1, first.state, new Date('2027-01-01T12:00:00Z'))).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('allows back-to-back checkout and check-in days, and validates guests', () => {
    const first = requestStayBooking('stay-jerusalem-01', '2027-02-01', '2027-02-03', 2, emptyStayDemoState(), new Date('2027-01-01T12:00:00Z'));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(requestStayBooking('stay-jerusalem-01', '2027-02-03', '2027-02-05', 3, first.state, new Date('2027-01-01T12:00:00Z')).ok).toBe(true);
    expect(requestStayBooking('stay-jerusalem-01', '2027-02-05', '2027-02-07', 4, first.state, new Date('2027-01-01T12:00:00Z'))).toEqual({ ok: false, reason: 'dates' });
  });
});
