/** How Home Collection reads on screen — the list, an order, and the booking. */
import {
  HomeCollectionZone,
  LAB_ORDER_STEPS,
  LabOrder,
  LabOrderEvent,
  LabOrderStepKey,
  LabOrderTrack,
  LabTestItem,
  labOrderStepIndex,
  to12Hour,
  toISODate,
} from '@app/core';

/**
 * The portal's three visit windows. The value is what the backend stores and
 * the hospital reads, so it is sent exactly as the portal sends it.
 */
export const LAB_ORDER_SLOTS = [
  { value: '08:00-11:00', labelKey: 'homeCollection.slot.morning', hintKey: 'homeCollection.slot.morningHint', icon: 'weather-sunset-up' },
  { value: '12:00-15:00', labelKey: 'homeCollection.slot.afternoon', hintKey: 'homeCollection.slot.afternoonHint', icon: 'weather-sunny' },
  { value: '16:00-19:00', labelKey: 'homeCollection.slot.evening', hintKey: 'homeCollection.slot.eveningHint', icon: 'weather-sunset-down' },
] as const;

/** A status in the patient's words, as the portal puts it: no hospital confirmation, a collector accepts. */
export const STATUS_LABEL_KEY: Record<string, string> = {
  requested: 'homeCollection.status.findingCollector',
  confirmed: 'homeCollection.status.findingCollector',
  assigned: 'homeCollection.status.assigned',
  on_the_way: 'homeCollection.status.onTheWay',
  collected: 'homeCollection.status.collected',
  in_lab: 'homeCollection.status.inLab',
  report_ready: 'homeCollection.status.reportReady',
  completed: 'homeCollection.status.completed',
  cancelled: 'homeCollection.status.cancelled',
};

/** Each step of the order's line, by name. */
export const STEP_LABEL_KEY: Record<LabOrderStepKey, string> = {
  placed: 'homeCollection.step.placed',
  assigned: 'homeCollection.status.assigned',
  on_the_way: 'homeCollection.status.onTheWay',
  arrived: 'homeCollection.status.arrived',
  collected: 'homeCollection.status.collected',
  in_lab: 'homeCollection.status.inLab',
  report_ready: 'homeCollection.status.reportReady',
};

/** What comes next on the order's line, said ahead ("The sample reaches the lab") — none after the report. */
export const NEXT_STEP_KEY: Partial<Record<LabOrderStepKey, string>> = {
  assigned: 'homeCollection.next.assigned',
  on_the_way: 'homeCollection.next.onTheWay',
  arrived: 'homeCollection.next.arrived',
  collected: 'homeCollection.next.collected',
  in_lab: 'homeCollection.next.inLab',
  report_ready: 'homeCollection.next.reportReady',
};

/** "Next: The sample reaches the lab" — '' on the last step, a cancelled order, or a status the app does not know. */
export const nextStepText = (order: LabOrder | null | undefined, t: (key: string, options?: any) => string): string => {
  const now = labOrderStepIndex(order);
  const key = now >= 0 ? NEXT_STEP_KEY[LAB_ORDER_STEPS[now + 1]?.key as LabOrderStepKey] : undefined;
  return key ? t('homeCollection.nextStep', { label: t(key) }) : '';
};

/** Where the order stands: on the way reads "arrived" once the collector is at the door; an unknown status as sent. */
export const statusLabel = (order: LabOrder | null | undefined, t: (key: string) => string): string => {
  if (order?.status === 'on_the_way' && order?.arrivedAt) return t('homeCollection.status.arrived');
  const key = STATUS_LABEL_KEY[order?.status ?? ''];
  return key ? t(key) : order?.status ?? '';
};

/**
 * "Morning (8–11 AM)" for a fixed window; "9:00 AM – 10:00 AM" for a booked
 * slot (stored "09:00-10:00"); anything else as sent — the portal's rule.
 */
export const slotLabel = (value: string | null | undefined, t: (key: string) => string): string => {
  if (!value) return '';
  const slot = LAB_ORDER_SLOTS.find(item => item?.value === value);
  if (slot) return `${t(slot?.labelKey ?? '')} (${t(slot?.hintKey ?? '')})`;
  const match = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(value);
  return match ? `${to12Hour(match[1])} – ${to12Hour(match[2])}` : value;
};

/** "HC-2611-000123", or "#123" on an older order — the portal's order number. */
export const orderNumber = (order: LabOrder | null | undefined): string =>
  order?.orderCode || (order?.orderId ? `#${order?.orderId}` : '');

/** Where the collector goes, as the portal writes it: address, landmark, zone. */
export const orderAddress = (order: LabOrder | null | undefined): string =>
  [order?.address, order?.landmark, order?.zoneName].filter(Boolean).join(', ');

/**
 * The visit day, short: "Today, 21 Dec", "Tomorrow, 22 Dec", "24 Dec" — with
 * the year only when it is not this year's. '' without a valid 'YYYY-MM-DD'.
 */
export const visitDay = (
  iso: string | null | undefined,
  months: string[],
  t: (key: string) => string,
  now = new Date(),
): string => {
  const text = String(iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return '';
  const [year, month, day] = text.split('-').map(Number);
  const short = `${day} ${months?.[(month ?? 1) - 1] ?? ''}`.trim();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (text === toISODate(now)) return `${t('homeCollection.today')}, ${short}`;
  if (text === toISODate(tomorrow)) return `${t('homeCollection.tomorrow')}, ${short}`;
  return year === now.getFullYear() ? short : `${short} ${year}`;
};

/**
 * The visit time, short enough for a tile: "9:00–9:30 AM" for a booked slot
 * (the period once when both ends share it), a fixed window as `slotLabel`
 * words it, anything else as sent.
 */
export const slotShort = (value: string | null | undefined, t: (key: string) => string): string => {
  const match = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(String(value ?? ''));
  // A fixed window ("08:00-11:00") reads by its name, as everywhere else.
  if (!match || LAB_ORDER_SLOTS.some(slot => slot?.value === value)) return slotLabel(value, t);
  const [from, to] = [to12Hour(match[1]), to12Hour(match[2])];
  const [fromTime, fromPeriod] = from.split(' ');
  const [, toPeriod] = to.split(' ');
  return fromPeriod && fromPeriod === toPeriod ? `${fromTime}–${to}` : `${from}–${to}`;
};

/** Before the sample is taken — the steps that change by the minute, and the cash still owed at the door. */
export const isLabOrderMoving = (order?: { status?: string } | null): boolean =>
  ['requested', 'confirmed', 'assigned', 'on_the_way'].includes(order?.status ?? '');

/** How near the door an order is, for putting the most pressing one first. */
const URGENCY: Record<string, number> = { on_the_way: 0, assigned: 1, confirmed: 2, requested: 3 };

/** Whole days between a 'YYYY-MM-DD' visit and today, either way; far off when there is none. */
const daysFromToday = (iso: string | null | undefined, now: Date): number => {
  const text = String(iso ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return Number.MAX_SAFE_INTEGER;
  const [year, month, day] = text.split('-').map(Number);
  const visit = Date.UTC(year, (month ?? 1) - 1, day ?? 1);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.abs(Math.round((visit - today) / 86_400_000));
};

/** A visit day already gone and nothing done on the order today — one the server was never told to close. */
const isLeftOpen = (order: LabOrder | null | undefined, now: Date): boolean => {
  const today = toISODate(now);
  const day = String(order?.preferredDate ?? '').slice(0, 10);
  const touched = String(order?.updatedAt ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day < today && touched < today;
};

/**
 * What Home re-reads for every few seconds: before the sample, not left open
 * from a past day, and due now — the collector on the way, or the visit day
 * come. A booking days ahead changes too seldom to poll for; Home still reads
 * it whenever it is opened.
 */
export const isLabOrderLive = (order: LabOrder | null | undefined, now = new Date()): boolean => {
  if (!isLabOrderMoving(order) || isLeftOpen(order, now)) return false;
  if (order?.status === 'on_the_way') return true;
  const day = String(order?.preferredDate ?? '').slice(0, 10);
  return !/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= toISODate(now);
};

/**
 * The going order Home shows: an order left open from a past day only when
 * there is no other; then the collector on the way first, then accepted, then
 * waiting for one; within each, the visit nearest today, then the one at the door.
 */
export const pickHomeOrder = (orders: LabOrder[] | null | undefined, now = new Date()): LabOrder | null =>
  [...(orders ?? [])].sort((a, b) => {
    const stale = Number(isLeftOpen(a, now)) - Number(isLeftOpen(b, now));
    if (stale) return stale;
    const rank = (URGENCY[a?.status ?? ''] ?? 9) - (URGENCY[b?.status ?? ''] ?? 9);
    if (rank) return rank;
    const near = daysFromToday(a?.preferredDate, now) - daysFromToday(b?.preferredDate, now);
    if (near) return near;
    return Number(!!b?.arrivedAt) - Number(!!a?.arrivedAt);
  })[0] ?? null;

/** The days an order can move to — today and the four after it, as the portal offers. */
export const RESCHEDULE_DAY_COUNT = 5;

export const rescheduleDays = (now = new Date()): string[] =>
  Array.from({ length: RESCHEDULE_DAY_COUNT }, (_, index) =>
    toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + index)),
  );

/** The server's reasons a slot cannot be booked, in the app's words; another is shown as sent. */
export const SLOT_REASON_KEY: Record<string, string> = {
  Full: 'homeCollection.slotReason.full',
  'Booking closed': 'homeCollection.slotReason.bookingClosed',
  'Not offered on this day': 'homeCollection.slotReason.notOffered',
  Unavailable: 'homeCollection.slotReason.unavailable',
  Closed: 'homeCollection.slotReason.closed',
};

export const slotReason = (reason: string | null | undefined, t: (key: string) => string): string => {
  const text = String(reason ?? '').trim();
  if (!text) return t(SLOT_REASON_KEY.Unavailable);
  return SLOT_REASON_KEY[text] ? t(SLOT_REASON_KEY[text]) : text;
};

/**
 * A server time in Bangladesh wall-clock (no zone) as a real instant, so a
 * phone in another zone still counts the minutes right. One with its own zone
 * is read as it is.
 */
export const bdInstant = (value: string | null | undefined): number => {
  // .NET writes up to seven fraction digits; three are all a Date needs, whatever the engine.
  const text = String(value ?? '')
    .trim()
    .replace(/(\.\d{3})\d+/, '$1');
  if (!text) return NaN;
  const zoned = /(Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : `${text}+06:00`;
  return new Date(zoned).getTime();
};

/** The collector's phone counts as lost after this many minutes without a report — the portal's line. */
export const TRACK_STALE_MINUTES = 3;

/** What the tracking card shows, from one Track answer — the portal's rules. */
export const trackView = (track: LabOrderTrack | null | undefined, now = Date.now()) => {
  const located = !!track?.live && track?.collectorLat !== null && track?.collectorLng !== null;
  const seen = bdInstant(track?.seenAt);
  const seenMinutes = Number.isNaN(seen) ? null : Math.max(0, Math.floor((now - seen) / 60_000));
  return {
    /** On the way, but no position yet. */
    waiting: !located,
    seenMinutes,
    stale: seenMinutes !== null && seenMinutes >= TRACK_STALE_MINUTES,
    hasHome: track?.patientLat !== null && track?.patientLat !== undefined && track?.patientLng !== null && track?.patientLng !== undefined,
  };
};

/** The tests an order is for, as the portal names it: the first two, then "+N". Instruments are not tests. */
export const orderTitle = (order: LabOrder | null | undefined): string => {
  const names = (order?.items ?? [])
    .filter(item => item?.kind !== 'instrument')
    .map(item => item?.itemName)
    .filter(Boolean);
  if (!names.length) return '';
  return `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`;
};

/**
 * The entries the portal lists besides the steps. Only these, and never their
 * note: the backend sends every entry with the staff's own wording (cash
 * deposits, a collector's reject reason, why the OTP was skipped).
 */
export const ACTIVITY_LABEL_KEY: Record<string, string> = {
  bill: 'homeCollection.event.bill',
  rescheduled: 'homeCollection.event.rescheduled',
  rated: 'homeCollection.event.rated',
  handover: 'homeCollection.event.handover',
};

/**
 * The order's activity the patient sees, oldest first as the backend sends it —
 * one line for the same thing in the same minute (a handover writes one per
 * tube or deposit, which read as the same line twice).
 */
export const activityEvents = (order: LabOrder | null | undefined): LabOrderEvent[] => {
  const seen = new Set<string>();
  return (order?.events ?? []).filter(event => {
    if (!ACTIVITY_LABEL_KEY[event?.eventType ?? '']) return false;
    const key = `${event?.eventType ?? ''}|${String(event?.createdAt ?? '').slice(0, 16)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Tests the booking asks for at a time, as the portal pages its list. */
export const BOOKING_TEST_PAGE = 20;

/**
 * The longest each field may be — what the backend's columns hold (the portal
 * caps only some of them); longer would fail on the server with no reason given.
 */
// The phone box holds what people paste ("+880 1712-345 678"): the column is 30; the 11 digits are sent.
export const BOOKING_LIMITS = { address: 500, landmark: 200, phone: 30, coupon: 50, note: 1000 } as const;

export const ADDRESS_LABELS = ['home', 'office', 'other'] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

/**
 * Where the last home visit went — this patient's newest order with an address, else the
 * account's — for the booking's one-tap "use the last address". The app's own shortcut: the
 * portal asks for the address afresh each time.
 */
export const lastHomeAddress = (orders: LabOrder[] | null | undefined, regId: number | null | undefined): LabOrder | null => {
  const rows = (orders ?? []).filter(order => order?.collectionType !== 'hospital' && !!order?.address?.trim());
  const newest = (list: LabOrder[]) =>
    list.reduce<LabOrder | null>((best, order) => ((order?.orderId ?? 0) > (best?.orderId ?? 0) ? order : best), null);
  return newest(rows.filter(order => order?.patientRegistrationId === regId)) ?? newest(rows);
};

/**
 * The last page of the test list, as the portal decides it: a short page, or a
 * page with nothing new (an older backend ignores skip and take and would send
 * the same rows for ever).
 */
export const isLastTestPage = (page: LabTestItem[] | null | undefined, seenIds: Set<number>, isFirst: boolean): boolean => {
  const rows = page ?? [];
  if (rows.length < BOOKING_TEST_PAGE) return true;
  return !isFirst && rows.every(item => seenIds.has(item?.itemId ?? 0));
};

/** An area's charge for these tests: none once the tests reach its "free above" — the portal's sum. */
export const zoneCharge = (zone: HomeCollectionZone | null | undefined, testsTotal: number): number => {
  if (!zone) return 0;
  const freeAbove = zone?.freeAbove ?? 0;
  return freeAbove > 0 && (testsTotal ?? 0) >= freeAbove ? 0 : zone?.charge ?? 0;
};

/**
 * The home-collection charge: the picked area's where the hospital has areas
 * (nothing until one is picked), else the one charge it set for every visit.
 */
export const bookingFee = (
  zones: HomeCollectionZone[] | null | undefined,
  zone: HomeCollectionZone | null | undefined,
  testsTotal: number,
  branchFee: number,
): number => ((zones?.length ?? 0) > 0 ? zoneCharge(zone, testsTotal) : Math.max(0, branchFee ?? 0));

/** A coupon check holds only for the code and the tests it was made for. */
export const couponKey = (code: string, tests: LabTestItem[] | null | undefined): string =>
  `${code ?? ''}|${(tests ?? []).map(item => item?.itemId ?? 0).join(',')}`;

/** Kilometres between two points on the earth — the portal's haversine. */
export const kmBetween = (aLat: number, aLng: number, bLat: number, bLng: number): number => {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/**
 * The area a point falls in, as the portal picks it: the nearest open area
 * whose radius holds the point. `mapped` says whether any area has a place on
 * the map at all — when one does and none holds the point, the patient is told.
 */
export const zoneAt = (
  zones: HomeCollectionZone[] | null | undefined,
  here: { lat: number; lng: number } | null | undefined,
): { zone: HomeCollectionZone | null; mapped: boolean } => {
  const mapped = (zones ?? []).filter(
    zone =>
      zone?.status === 'active' &&
      zone?.lat !== null &&
      zone?.lat !== undefined &&
      zone?.lng !== null &&
      zone?.lng !== undefined &&
      (zone?.radiusKm ?? 0) > 0,
  );
  if (!here) return { zone: null, mapped: mapped.length > 0 };
  const inside = mapped
    .map(zone => ({ zone, km: kmBetween(here.lat, here.lng, zone?.lat ?? 0, zone?.lng ?? 0) }))
    .filter(row => row.km <= (row.zone?.radiusKm ?? 0))
    .sort((a, b) => a.km - b.km)[0];
  return { zone: inside?.zone ?? null, mapped: mapped.length > 0 };
};
