import { CollectorJob, CollectorJobs } from '@app/core';
import {
  alertIds,
  byCollectedDay,
  clockOf,
  collectorStatusLabel,
  ageOf,
  cashProblem,
  cashRule,
  checklistFor,
  dayCounts,
  directionsUrl,
  distanceText,
  doneJobs,
  handoverSummary,
  isWaitingForDesk,
  jobPhase,
  newJobs,
  slotText,
  tubeColour,
  tubeSummary,
  jobClock,
  visitBlocks,
  visitsAhead,
  whatsappUrl,
  whoOf,
  visitDayText,
} from './collectorUi';

// The real date helpers, without loading the whole core (its stores need native storage).
jest.mock('@app/core', () => jest.requireActual('../../../packages/core/src/utils/format'));

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key.split('.').pop()}(${Object.values(options).join('|')})` : key.split('.').pop() ?? key;

const job = (over: Partial<CollectorJob>): CollectorJob =>
  ({ orderId: 1, status: 'assigned', tests: [], fasting: [], tubes: [], lat: null, lng: null, ...over }) as CollectorJob;
const day = (over: Partial<CollectorJobs>): CollectorJobs =>
  ({ jobs: [], toHandOver: [], cashInHand: 0, open: [], otherDays: [], history: [], ...over }) as CollectorJobs;

describe('a visit, step by step', () => {
  it('counts the steps as the portal does', () => {
    expect(jobPhase(job({ status: 'assigned' }))).toBe(0);
    expect(jobPhase(job({ status: 'on_the_way' }))).toBe(1);
    expect(jobPhase(job({ status: 'on_the_way', arrivedAt: '2026-12-01T10:00:00' }))).toBe(2);
    expect(jobPhase(job({ status: 'on_the_way', arrivedAt: 'x', otpVerifiedAt: 'y' }))).toBe(3);
    expect(jobPhase(job({ status: 'collected' }))).toBe(4);
    expect(jobPhase(null)).toBe(4);
  });

  it('holds a job sent back to the desk, where no step moves it', () => {
    expect(isWaitingForDesk(job({ status: 'requested' }))).toBe(true);
    expect(isWaitingForDesk(job({ status: 'confirmed' }))).toBe(true);
    expect(isWaitingForDesk(job({ status: 'assigned' }))).toBe(false);
  });
});

describe('naming', () => {
  it('names the patient with sex and age, as the portal does', () => {
    const today = new Date(2026, 11, 1);
    expect(ageOf('1983-12-02', today)).toBe(42);
    expect(ageOf('1983-12-01', today)).toBe(43);
    expect(whoOf(job({ patientName: 'Abir', gender: 'male', patientDob: '1983-06-01' }), today)).toBe('Abir · M, 43');
    expect(whoOf(job({ patientName: 'Rima', gender: '', patientDob: '' }), today)).toBe('Rima');
  });

  it('writes a slot with one AM/PM, and keeps anything else', () => {
    expect(slotText('09:00-10:00')).toBe('9:00–10:00 AM');
    expect(slotText('15:00-16:00')).toBe('3:00–4:00 PM');
    expect(slotText('after lunch')).toBe('after lunch');
  });
});

describe("the collector's day", () => {
  const data = day({
    jobs: [
      job({ orderId: 1, status: 'assigned', acceptedAt: 'a', visitDate: '2026-12-01', slot: '15:00-16:00' }),
      job({ orderId: 2, status: 'on_the_way', visitDate: '2026-12-01', slot: '09:00-10:00' }),
      job({ orderId: 3, status: 'assigned', visitDate: '2026-12-01' }),
      job({ orderId: 4, status: 'requested', visitDate: '2026-12-01' }),
      job({ orderId: 5, status: 'collected', visitDate: '2026-12-01', collectedAt: '2026-12-01T11:00:00' }),
    ],
    otherDays: [
      job({ orderId: 6, status: 'assigned', acceptedAt: 'a', visitDate: '2026-11-30' }),
      job({ orderId: 7, status: 'assigned', acceptedAt: 'a', visitDate: '2026-12-02' }),
      job({ orderId: 8, status: 'assigned', acceptedAt: 'a', visitDate: '' }),
    ],
    open: [job({ orderId: 9, status: 'requested' })],
    history: [
      job({ orderId: 5, status: 'collected', collectedAt: '2026-12-01T11:00:00' }),
      job({ orderId: 10, status: 'in_lab', collectedAt: '2026-11-29T10:00:00' }),
    ],
  });

  it('lists the visits ahead: on the way first, missed, today, tomorrow, no date last', () => {
    expect(visitsAhead(data, '2026-12-01').map(row => [row.job.orderId, row.group])).toEqual([
      [2, 'onTheWay'],
      [6, 'missed'],
      [1, 'today'],
      [7, 'tomorrow'],
      [8, 'noDate'],
    ]);
  });

  it('heads each group once, and each day apart among the missed and later ones', () => {
    const rows = [
      { job: job({ orderId: 1, visitDate: '2026-12-01' }), group: 'today' as const },
      { job: job({ orderId: 2, visitDate: '2026-12-01' }), group: 'today' as const },
      { job: job({ orderId: 3, visitDate: '2026-12-04' }), group: 'later' as const },
      { job: job({ orderId: 4, visitDate: '2026-12-04' }), group: 'later' as const },
      { job: job({ orderId: 5, visitDate: '2026-12-05' }), group: 'later' as const },
    ];
    expect(visitBlocks(rows).map(block => [block.group, block.day, block.jobs.map(row => row.orderId)])).toEqual([
      ['today', '', [1, 2]],
      ['later', '2026-12-04', [3, 4]],
      ['later', '2026-12-05', [5]],
    ]);
    expect(visitBlocks(null)).toEqual([]);
  });

  it('reads a row time from the slot, or from the collection for a done one', () => {
    expect(clockOf('09:05')).toEqual({ clock: '9:05', part: 'morning' });
    expect(clockOf('12:30')).toEqual({ clock: '12:30', part: 'noon' });
    expect(clockOf('16:00')).toEqual({ clock: '4:00', part: 'afternoon' });
    expect(clockOf('18:45')).toEqual({ clock: '6:45', part: 'evening' });
    expect(clockOf('21:00')).toEqual({ clock: '9:00', part: 'night' });
    expect(clockOf('00:15')).toEqual({ clock: '12:15', part: 'lateNight' });
    expect(clockOf('after lunch')).toBeNull();
    expect(jobClock(job({ slot: '15:00-16:00' }))).toEqual({ clock: '3:00', part: 'afternoon' });
    expect(jobClock(job({ slot: 'after lunch' }))).toBeNull();
    expect(jobClock(job({ collectedAt: '2026-12-01T08:02:00' }), true)).toEqual({ clock: '8:02', part: 'morning' });
    expect(jobClock(job({ collectedAt: '' }), true)).toBeNull();
  });

  it('keeps new jobs (not accepted) apart, and splits the collected ones by day', () => {
    expect(newJobs(data).map(row => row.orderId)).toEqual([3]);
    const done = doneJobs(data, '2026-12-01');
    expect(done.today.map(row => row.orderId)).toEqual([5]);
    expect(done.earlier.map(row => row.orderId)).toEqual([10]);
  });

  it('calls a job given to me but not accepted "New", never "Accepted"', () => {
    expect(collectorStatusLabel(job({ status: 'assigned', acceptedAt: '' }), t)).toBe('new');
    expect(collectorStatusLabel(job({ status: 'assigned', acceptedAt: '2026-12-01T10:00:00' }), t)).toBe('accepted');
  });

  it('counts for the alert what the portal counts: not accepted, requested or confirmed, open', () => {
    expect(alertIds(data).sort()).toEqual([3, 4, 9]);
  });
});

describe('at the door', () => {
  it('builds the checklist: the branch list (or the defaults), fasting and tubes', () => {
    const me = { collectorId: 1, name: 'E', zones: '', checklist: ['ID seen'], onDuty: true };
    const order = job({ fasting: ['FBS: 8 hours'], tubes: [{ tubeId: 1, container: 'EDTA', sampleType: 'Blood', tests: '', barcode: '' }] });
    expect(checklistFor(me, order, t)).toEqual(['ID seen', 'fasting(FBS: 8 hours)', 'tubes(1 × EDTA)']);
    expect(checklistFor({ ...me, checklist: [] }, job({}), t)).toEqual(['nameAge', 'consent', 'tubesPlain']);
  });

  it('counts tubes and colours them by name', () => {
    const order = job({
      tubes: [
        { tubeId: 1, container: 'EDTA', sampleType: '', tests: '', barcode: '' },
        { tubeId: 2, container: 'EDTA', sampleType: '', tests: '', barcode: '' },
        { tubeId: 3, container: 'Plain', sampleType: '', tests: '', barcode: '' },
      ],
    });
    expect(tubeSummary(order)).toBe('2 × EDTA, 1 × Plain');
    expect(tubeColour('EDTA (purple)')).toBe('#7C3AED');
    expect(tubeColour('Sodium citrate')).toBe('#2563EB');
    expect(tubeColour('Unknown')).toBe('#94A3B8');
  });

  it('checks the cash against the total and the minimum, only for an unbilled cash order', () => {
    const order = job({ paymentMethod: 'cash', amount: 1000, minCash: 500, minCashPercent: 50, billCode: '' });
    expect(cashProblem(order, '')).toBe('empty');
    expect(cashProblem(order, '1200')).toBe('above');
    expect(cashProblem(order, '400')).toBe('below');
    expect(cashProblem(order, '500')).toBeNull();
    expect(cashProblem({ ...order, billCode: 'B-1' }, '')).toBeNull();
    // A draft bill the desk linked: no code yet, but billed all the same — no cash is asked.
    expect(cashProblem({ ...order, billPublicId: '7f3c2a10-0000-4000-8000-000000000001' }, '')).toBeNull();
  });

  it('asks for the due of a bill the desk raised before the visit, until the sample is taken', () => {
    // As the server sends one: Tk 1000 billed, Tk 400 paid at the desk, 50% at least (Tk 500, so 100 more).
    const order = job({
      status: 'on_the_way',
      paymentMethod: 'cash',
      amount: 600,
      minCash: 100,
      minCashPercent: 50,
      billCode: 'B-1',
      billPublicId: '7f3c2a10-0000-4000-8000-000000000001',
      billTotal: 1000,
      billPaid: 400,
      billDue: 600,
    });
    expect(cashRule(order)).toEqual({ max: 600, min: 100, percent: 50, billed: true });
    expect(cashProblem(order, '')).toBe('empty');
    expect(cashProblem(order, '700')).toBe('above');
    expect(cashProblem(order, '50')).toBe('below');
    expect(cashProblem(order, '600')).toBeNull();
    // Paid at the desk: the server says "paid". Collected: the amount is the order's total again.
    expect(cashRule({ ...order, paymentMethod: 'paid', amount: 1000, billDue: 0 })).toBeNull();
    expect(cashRule({ ...order, status: 'collected', amount: 1000, billDue: 200 })).toBeNull();
    expect(cashRule({ ...order, status: 'collected' })).toBeNull();
    // The patient's own order with a part-paid bill: its amount stays the total, and the server takes no cash.
    expect(cashRule({ ...order, amount: 1000 })).toBeNull();
  });
});

describe('handover and links', () => {
  it('sums the tubes, the cash and the oldest sample', () => {
    const now = Date.UTC(2026, 11, 1, 6, 0, 0); // 12:00 in Dhaka
    const summary = handoverSummary(
      day({
        cashInHand: 900,
        toHandOver: [
          job({ orderId: 1, collectedAt: '2026-12-01T09:30:00', tubes: [] }),
          job({ orderId: 2, collectedAt: '2026-12-01T11:00:00', tubes: [{ tubeId: 1 } as any, { tubeId: 2 } as any] }),
        ],
      }),
      now,
    );
    expect(summary).toEqual({ orders: 2, tubes: 3, cash: 900, oldestMinutes: 150 });
  });

  it('measures and routes to the pin, else the address in Dhaka', () => {
    const pinned = job({ lat: 23.8069, lng: 90.3687 });
    expect(distanceText({ lat: 23.8759, lng: 90.3795 }, pinned)).toBe('7.8 km');
    expect(distanceText(null, pinned)).toBe('');
    expect(directionsUrl(pinned, { lat: 1, lng: 2 })).toBe(
      'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=1,2&destination=23.8069%2C90.3687',
    );
    expect(directionsUrl(job({ address: 'House 6, Road 2', landmark: 'Mirpur 10' }))).toBe(
      `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent('House 6, Road 2, Mirpur 10, Dhaka')}`,
    );
    expect(directionsUrl(job({}))).toBe('');
  });

  it("opens the patient's WhatsApp with the bill, the number in full", () => {
    const url = whatsappUrl(
      job({ phone: '01711-000000', patientName: 'Abir', billCode: 'B-1', billTotal: 1200 }),
      'https://x/pdf',
      t,
      'https://mediplex.app/report/g',
    );
    expect(url.startsWith('https://wa.me/8801711000000?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toBe(
      'Abir — bill B-1: ৳1,200.\ninvoicePdf: https://x/pdf\nreports: https://mediplex.app/report/g',
    );
    expect(whatsappUrl(job({ phone: '' }), '', t)).toBe('');
  });
});

describe('dayCounts', () => {
  it('counts the day as the portal handover tab does, leaving out jobs sent back to the desk', () => {
    expect(
      dayCounts(
        day({
          jobs: [
            job({ orderId: 1, status: 'assigned' }),
            job({ orderId: 2, status: 'collected', paymentMethod: 'cash', handoverAt: 'x' }),
            job({ orderId: 3, status: 'in_lab', paymentMethod: '' }),
            job({ orderId: 4, status: 'requested' }),
          ],
        }),
      ),
    ).toEqual({ visits: 3, collected: 2, left: 1, paidCash: 1, paidNoCash: 1, handedOver: 1 });
  });
});

describe('byCollectedDay', () => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const words = { today: 'Today', yesterday: 'Yesterday', noDate: 'No date' };

  it('heads each new day once, in the order the server sent', () => {
    const rows = byCollectedDay(
      [
        job({ orderId: 1, collectedAt: '2026-12-12T16:00:00' }),
        job({ orderId: 2, collectedAt: '2026-12-12T09:30:00' }),
        job({ orderId: 3, collectedAt: '2026-12-02T10:00:00' }),
        job({ orderId: 4, collectedAt: undefined }),
      ],
      months,
      words,
      '2026-12-13',
    );
    expect(rows.map(row => [row.job.orderId, row.heading])).toEqual([
      [1, 'Yesterday'],
      [2, null],
      [3, expect.stringContaining('Dec')],
      [4, 'No date'],
    ]);
  });

  it('is empty for nothing', () => {
    expect(byCollectedDay(null, months, words)).toEqual([]);
  });
});

describe('visitDayText', () => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const words = { today: 'Today', tomorrow: 'Tomorrow' };
  it('says today and tomorrow in words — across a month end too — and any other day in full', () => {
    expect(visitDayText('2026-12-21', months, words, '2026-12-21')).toBe('Today');
    expect(visitDayText('2026-12-22', months, words, '2026-12-21')).toBe('Tomorrow');
    expect(visitDayText('2027-01-01', months, words, '2026-12-31')).toBe('Tomorrow');
    expect(visitDayText('2026-12-20', months, words, '2026-12-21')).toBe('Dec 20, 2026');
    expect(visitDayText('2026-12-21T09:00:00', months, words, '2026-12-21')).toBe('Today');
    expect(visitDayText(null, months, words, '2026-12-21')).toBe('');
    expect(visitDayText(undefined, months, words)).toBe('');
  });
});
