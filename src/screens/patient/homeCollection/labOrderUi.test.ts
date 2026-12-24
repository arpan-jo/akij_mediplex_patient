import { LabOrder } from '@app/core';
import {
  ACTIVITY_LABEL_KEY,
  activityEvents,
  bdInstant,
  isLabOrderLive,
  isLabOrderMoving,
  kmBetween,
  lastHomeAddress,
  nextStepText,
  orderAddress,
  orderNumber,
  orderTitle,
  pickHomeOrder,
  rescheduleDays,
  slotLabel,
  slotReason,
  slotShort,
  statusLabel,
  trackView,
  visitDay,
  zoneAt,
} from './labOrderUi';

// The real date helpers and order steps, without loading the whole core (its stores need
// native storage) or the network layer behind the repository.
jest.mock('../../../../packages/core/src/network/apiRequest', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@app/core', () => ({
  ...jest.requireActual('../../../../packages/core/src/utils/format'),
  ...jest.requireActual('../../../../packages/core/src/repositories/LabOrderRepository'),
}));

const t = (key: string) => key.split('.').pop() ?? key;

const order = (over: Partial<LabOrder>): LabOrder => ({ items: [], events: [], ...over } as unknown as LabOrder);

describe('slotLabel', () => {
  it('names a fixed window, writes a booked slot in 12-hour time, and keeps anything else as sent', () => {
    expect(slotLabel('08:00-11:00', t)).toBe('morning (morningHint)');
    expect(slotLabel('09:00-10:30', t)).toBe('9:00 AM – 10:30 AM');
    expect(slotLabel('12:00-13:00', t)).toBe('12:00 PM – 1:00 PM');
    expect(slotLabel('after lunch', t)).toBe('after lunch');
    expect(slotLabel('', t)).toBe('');
    expect(slotLabel(null, t)).toBe('');
  });
});

describe('orderNumber / orderAddress', () => {
  it('uses the order code, else the id', () => {
    expect(orderNumber(order({ orderCode: 'HC-2611-000123', orderId: 123 }))).toBe('HC-2611-000123');
    expect(orderNumber(order({ orderCode: '', orderId: 123 }))).toBe('#123');
    expect(orderNumber(null)).toBe('');
  });

  it('writes the address with its landmark and zone, leaving out what is missing', () => {
    expect(orderAddress(order({ address: 'House 6', landmark: 'Near the mosque', zoneName: 'Mirpur' }))).toBe(
      'House 6, Near the mosque, Mirpur',
    );
    expect(orderAddress(order({ address: 'House 6', landmark: '', zoneName: '' }))).toBe('House 6');
  });
});

describe('rescheduleDays', () => {
  it('offers today and the four days after it, across a month', () => {
    expect(rescheduleDays(new Date(2026, 10, 29, 23, 0))).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
  });
});

describe('slotReason', () => {
  it('words the server reasons it knows and keeps any other as sent', () => {
    expect(slotReason('Full', t)).toBe('full');
    expect(slotReason('Booking closed', t)).toBe('bookingClosed');
    expect(slotReason('Not offered on this day', t)).toBe('notOffered');
    expect(slotReason('Closed', t)).toBe('closed');
    expect(slotReason('Doctor on leave', t)).toBe('Doctor on leave');
    expect(slotReason('', t)).toBe('unavailable');
  });
});

describe('tracking', () => {
  const now = Date.UTC(2026, 10, 30, 4, 10, 0); // 10:10 in Dhaka

  it('reads a server time as Dhaka time whatever the phone is set to', () => {
    expect(bdInstant('2026-11-30T10:05:00')).toBe(Date.UTC(2026, 10, 30, 4, 5, 0));
    expect(bdInstant('2026-11-30T04:05:00Z')).toBe(Date.UTC(2026, 10, 30, 4, 5, 0));
    // .NET's seven fraction digits: read to the millisecond.
    expect(bdInstant('2026-11-30T10:05:00.1263996')).toBe(Date.UTC(2026, 10, 30, 4, 5, 0, 126));
    expect(Number.isNaN(bdInstant(''))).toBe(true);
  });

  const live = {
    live: true,
    collectorName: 'Rahim',
    collectorLat: 23.8,
    collectorLng: 90.36,
    seenAt: '2026-11-30T10:09:30',
    patientLat: 23.81,
    patientLng: 90.37,
    distanceKm: 1.2,
    etaMinutes: 6,
  };

  it('shows a fresh position as live', () => {
    expect(trackView(live, now)).toEqual({ waiting: false, seenMinutes: 0, stale: false, hasHome: true });
  });

  it('calls the signal lost after three minutes without a report', () => {
    expect(trackView({ ...live, seenAt: '2026-11-30T10:07:00' }, now)).toMatchObject({ seenMinutes: 3, stale: true });
    expect(trackView({ ...live, seenAt: '2026-11-30T10:07:30' }, now)).toMatchObject({ seenMinutes: 2, stale: false });
  });

  it('waits while there is no position, and knows when the booking had no location', () => {
    expect(trackView({ ...live, live: false }, now).waiting).toBe(true);
    expect(trackView({ ...live, collectorLat: null }, now).waiting).toBe(true);
    expect(trackView({ ...live, patientLat: null, patientLng: null }, now).hasHome).toBe(false);
    expect(trackView(null, now)).toMatchObject({ waiting: true, seenMinutes: null, stale: false });
  });
});

describe('orderTitle', () => {
  it('names the first two tests and counts the rest, leaving instruments out', () => {
    const title = orderTitle(
      order({
        items: [
          { itemId: 1, itemName: 'CBC', price: 0, kind: 'pathology' },
          { itemId: 9, itemName: 'Tube', price: 0, kind: 'instrument' },
          { itemId: 2, itemName: 'ESR', price: 0, kind: 'pathology' },
          { itemId: 3, itemName: 'Lipid', price: 0, kind: 'pathology' },
          { itemId: 4, itemName: 'X-Ray', price: 0, kind: 'radiology' },
        ],
      }),
    );
    expect(title).toBe('CBC, ESR +2');
  });

  it('is empty without tests', () => {
    expect(orderTitle(null)).toBe('');
  });
});

describe('statusLabel', () => {
  it('words each status as the portal does, arrival included', () => {
    expect(statusLabel(order({ status: 'requested' }), t)).toBe('findingCollector');
    expect(statusLabel(order({ status: 'confirmed' }), t)).toBe('findingCollector');
    expect(statusLabel(order({ status: 'assigned' }), t)).toBe('assigned');
    expect(statusLabel(order({ status: 'on_the_way' }), t)).toBe('onTheWay');
    expect(statusLabel(order({ status: 'on_the_way', arrivedAt: '2026-11-30T10:05:00' }), t)).toBe('arrived');
    expect(statusLabel(order({ status: 'in_lab' }), t)).toBe('inLab');
    expect(statusLabel(order({ status: 'report_ready' }), t)).toBe('reportReady');
    expect(statusLabel(order({ status: 'something_new' }), t)).toBe('something_new');
  });
});

describe('the activity list', () => {
  it('keeps only the entries the portal lists and never needs their notes', () => {
    const events = activityEvents(
      order({
        events: [
          { eventId: 1, actorType: 'patient', eventType: 'created', status: '', note: '', createdAt: '' },
          { eventId: 2, actorType: 'system', eventType: 'sms', status: '', note: 'Hotline 09610', createdAt: '' },
          { eventId: 3, actorType: 'collector', eventType: 'status', status: 'assigned', note: 'reason', createdAt: '' },
          { eventId: 4, actorType: 'staff', eventType: 'bill', status: '', note: '', createdAt: '' },
          { eventId: 5, actorType: 'collector', eventType: 'handover', status: '', note: 'Cash deposit CD-12', createdAt: '' },
          { eventId: 6, actorType: 'collector', eventType: 'collector', status: '', note: 'Rejected: far', createdAt: '' },
          { eventId: 7, actorType: 'patient', eventType: 'rescheduled', status: '', note: '', createdAt: '' },
          { eventId: 8, actorType: 'patient', eventType: 'rated', status: '', note: '', createdAt: '' },
          { eventId: 9, actorType: 'staff', eventType: 'labels', status: '', note: 'TUBE-1', createdAt: '' },
        ],
      }),
    );
    expect(events.map(event => event.eventId)).toEqual([4, 5, 7, 8]);
    expect(events.map(event => t(ACTIVITY_LABEL_KEY[event.eventType]))).toEqual([
      'bill',
      'handover',
      'rescheduled',
      'rated',
    ]);
  });

  it('shows the same thing in the same minute once', () => {
    const at = (eventId: number, eventType: string, createdAt: string) =>
      ({ eventId, actorType: 'collector', eventType, status: '', note: '', createdAt });
    const events = activityEvents(
      order({
        events: [
          at(1, 'rescheduled', '2026-12-21T12:39:10'),
          at(2, 'rescheduled', '2026-12-21T12:40:02'),
          at(3, 'handover', '2026-12-21T13:13:05.1234567'),
          at(4, 'handover', '2026-12-21T13:13:40'),
          at(5, 'bill', '2026-12-21T13:13:41'),
        ],
      }),
    );
    // Two moves a minute apart are two lines; one handover written twice is one.
    expect(events.map(event => event.eventId)).toEqual([1, 2, 3, 5]);
  });
});

describe('nextStepText', () => {
  const say = (key: string, options?: any) => (options?.label ? `next:${options.label}` : key.split('.').pop() ?? key);
  it('says the step after the one the order is on, and nothing after the report', () => {
    expect(nextStepText(order({ status: 'requested' }), say)).toBe('next:assigned');
    expect(nextStepText(order({ status: 'on_the_way' }), say)).toBe('next:arrived');
    // At the door, the next thing is the sample.
    expect(nextStepText(order({ status: 'on_the_way', arrivedAt: '2026-12-21 13:02:00' }), say)).toBe('next:collected');
    expect(nextStepText(order({ status: 'collected' }), say)).toBe('next:inLab');
    expect(nextStepText(order({ status: 'in_lab' }), say)).toBe('next:reportReady');
    expect(nextStepText(order({ status: 'report_ready' }), say)).toBe('');
    expect(nextStepText(order({ status: 'cancelled' }), say)).toBe('');
    expect(nextStepText(null, say)).toBe('');
  });
});

describe('zoneAt', () => {
  const mirpur = { zoneId: 1, zoneName: 'Mirpur', charge: 300, freeAbove: 0, status: 'active', lat: 23.8069, lng: 90.3687, radiusKm: 3 };
  const uttara = { zoneId: 2, zoneName: 'Uttara', charge: 300, freeAbove: 0, status: 'active', lat: 23.8759, lng: 90.3795, radiusKm: 4 };
  const soon = { ...mirpur, zoneId: 3, zoneName: 'Mirpur DOHS', status: 'coming_soon' };
  const unmapped = { zoneId: 4, zoneName: 'Savar', charge: 0, freeAbove: 0, status: 'active', lat: null, lng: null, radiusKm: null };

  it('measures as the portal does', () => {
    expect(kmBetween(23.8069, 90.3687, 23.8759, 90.3795)).toBeCloseTo(7.75, 1);
  });

  it('picks the nearest open area that holds the point', () => {
    expect(zoneAt([soon, uttara, mirpur, unmapped], { lat: 23.81, lng: 90.37 })).toEqual({ zone: mirpur, mapped: true });
  });

  it('finds none outside every area, and knows whether any area is on the map', () => {
    expect(zoneAt([mirpur, uttara], { lat: 23.7, lng: 90.4 })).toEqual({ zone: null, mapped: true });
    expect(zoneAt([unmapped, soon], { lat: 23.81, lng: 90.37 })).toEqual({ zone: null, mapped: false });
    expect(zoneAt([], null)).toEqual({ zone: null, mapped: false });
  });
});

describe('visitDay / slotShort', () => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date(2026, 11, 31, 10, 0);

  it('says today and tomorrow, adds the year only for another year, and nothing without a date', () => {
    expect(visitDay('2026-12-31', months, t, now)).toBe('today, 31 Dec');
    expect(visitDay('2027-01-01', months, t, now)).toBe('tomorrow, 1 Jan');
    expect(visitDay('2026-12-24', months, t, now)).toBe('24 Dec');
    expect(visitDay('2027-01-05', months, t, now)).toBe('5 Jan 2027');
    expect(visitDay('', months, t, now)).toBe('');
    expect(visitDay(undefined, months, t, now)).toBe('');
  });

  it('writes a booked slot short, the period once when both ends share it', () => {
    expect(slotShort('09:00-09:30', t)).toBe('9:00–9:30 AM');
    expect(slotShort('11:30-12:00', t)).toBe('11:30 AM–12:00 PM');
    expect(slotShort('08:00-11:00', t)).toBe(slotLabel('08:00-11:00', t));
    expect(slotShort('', t)).toBe('');
  });
});

describe('Home card order', () => {
  it('re-reads often only before the sample is taken', () => {
    expect(['requested', 'confirmed', 'assigned', 'on_the_way'].every(status => isLabOrderMoving({ status }))).toBe(true);
    expect(['collected', 'in_lab', 'report_ready', 'completed', 'cancelled', ''].some(status => isLabOrderMoving({ status }))).toBe(false);
    expect(isLabOrderMoving(null)).toBe(false);
  });

  it('puts an order left open last, then the collector on the way, the visit nearest today, the one at the door', () => {
    const now = new Date(2026, 11, 21, 12, 0);
    const rows = [
      order({ orderId: 1, status: 'in_lab', preferredDate: '2026-12-01' }),
      order({ orderId: 2, status: 'requested', preferredDate: '2026-12-20' }),
      order({ orderId: 3, status: 'assigned', preferredDate: '2026-12-23' }),
      order({ orderId: 4, status: 'assigned', preferredDate: '2026-12-22' }),
    ];
    expect(pickHomeOrder(rows, now)?.orderId).toBe(4);
    // An old order left "at the door" does not hide today's collector on the way.
    const onTheWay = [
      order({ orderId: 5, status: 'on_the_way', preferredDate: '2026-12-02', arrivedAt: '2026-12-02 08:20:00' }),
      order({ orderId: 6, status: 'on_the_way', preferredDate: '2026-12-21' }),
    ];
    expect(pickHomeOrder([...rows, ...onTheWay], now)?.orderId).toBe(6);
    const today = [order({ orderId: 7, status: 'on_the_way', preferredDate: '2026-12-21', arrivedAt: '2026-12-21 11:50:00' })];
    expect(pickHomeOrder([...onTheWay, ...today], now)?.orderId).toBe(7);
    // An order left open from a past day comes after today's, whatever its step…
    const booked = order({ orderId: 8, status: 'confirmed', preferredDate: '2026-12-21' });
    expect(pickHomeOrder([onTheWay[0], booked], now)?.orderId).toBe(8);
    // …unless something was done on it today (a late visit), and it shows when it is the only one.
    const lateVisit = order({ ...onTheWay[0], orderId: 9, updatedAt: '2026-12-21T09:15:00' });
    expect(pickHomeOrder([booked, lateVisit], now)?.orderId).toBe(9);
    expect(pickHomeOrder([onTheWay[0]], now)?.orderId).toBe(5);
    // Home re-reads only for an order that can change by the minute.
    expect([booked, lateVisit, onTheWay[1]].every(row => isLabOrderLive(row, now))).toBe(true);
    expect(isLabOrderLive(onTheWay[0], now)).toBe(false);
    expect(isLabOrderLive(rows[0], now)).toBe(false);
    expect(isLabOrderLive(null, now)).toBe(false);
    // A booking days ahead is not polled for — unless its collector has already set off.
    expect(isLabOrderLive(rows[2], now)).toBe(false);
    expect(isLabOrderLive(order({ orderId: 10, status: 'requested', preferredDate: '2026-12-25' }), now)).toBe(false);
    expect(isLabOrderLive(order({ orderId: 11, status: 'on_the_way', preferredDate: '2026-12-22' }), now)).toBe(true);
    expect(pickHomeOrder([], now)).toBeNull();
    expect(pickHomeOrder(undefined, now)).toBeNull();
  });
});

describe('lastHomeAddress', () => {
  const rows = [
    order({ orderId: 4, patientRegistrationId: 7, collectionType: 'home', address: 'Old flat, Road 2' }),
    order({ orderId: 9, patientRegistrationId: 7, collectionType: 'home', address: 'House 12, Road 5' }),
    order({ orderId: 11, patientRegistrationId: 7, collectionType: 'hospital', address: 'Hospital desk' }),
    order({ orderId: 12, patientRegistrationId: 7, collectionType: 'home', address: '   ' }),
    order({ orderId: 10, patientRegistrationId: 8, collectionType: 'home', address: 'Mother, Dhanmondi' }),
  ];

  it("takes this patient's newest home address, not a hospital visit's or a blank one", () => {
    expect(lastHomeAddress(rows, 7)?.orderId).toBe(9);
    expect(lastHomeAddress(rows, 8)?.orderId).toBe(10);
  });

  it("falls back to the account's newest when this patient has none", () => {
    expect(lastHomeAddress(rows, 99)?.orderId).toBe(10);
    expect(lastHomeAddress(rows, null)?.orderId).toBe(10);
  });

  it('gives nothing when no order has an address', () => {
    expect(lastHomeAddress([], 7)).toBeNull();
    expect(lastHomeAddress(undefined, 7)).toBeNull();
    expect(lastHomeAddress([rows[2], rows[3]], 7)).toBeNull();
  });
});
