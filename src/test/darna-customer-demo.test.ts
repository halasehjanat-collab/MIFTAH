import { describe, expect, it } from 'vitest';
import { emptyCustomerDemoState, joinDemoWaitingList, recordRecentlyViewed, requestDemoAppointment, sendDemoInquiry } from '@/lib/darna-customer-demo';

describe('customer demo workflows', () => {
  it('records recently viewed properties and creates a property-specific conversation', () => {
    const viewed = recordRecentlyViewed('d1', emptyCustomerDemoState(), '2026-01-01T09:00:00.000Z');
    const next = sendDemoInquiry('d1', 'Could I schedule a visit?', viewed, '2026-01-01T09:05:00.000Z');
    expect(next.recentlyViewed[0]?.propertyId).toBe('d1');
    expect(next.conversations[0]).toMatchObject({ propertyId: 'd1', status: 'open', demo: true });
    expect(next.conversations[0]?.messages[0]?.body).toBe('Could I schedule a visit?');
  });

  it('prevents pending or confirmed demo viewings from double booking a property slot', () => {
    const first = requestDemoAppointment('d1', '2026-01-10', '10:00', 'Guest', emptyCustomerDemoState(), '2026-01-01T09:00:00.000Z');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = requestDemoAppointment('d1', '2026-01-10', '10:00', 'Another guest', first.state, '2026-01-01T09:00:00.000Z');
    expect(second).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('adds one illustrative waitlist entry per display name and property', () => {
    const first = joinDemoWaitingList('d1', 'Guest', emptyCustomerDemoState(), '2026-01-01T09:00:00.000Z');
    const duplicate = joinDemoWaitingList('d1', 'Guest', first, '2026-01-01T10:00:00.000Z');
    expect(duplicate.applications).toHaveLength(1);
    expect(duplicate.applications[0]).toMatchObject({ propertyId: 'd1', status: 'submitted', demo: true });
  });
});
