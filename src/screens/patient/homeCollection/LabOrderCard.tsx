import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  LAB_ORDER_STEPS,
  LabOrder,
  formatTaka,
  hasCollectorArrived,
  isActiveLabOrder,
  isLabOrderReportReady,
  labOrderStepIndex,
  showsLabOrderOtp,
} from '@app/core';
import { cardOutline, fontFamilies } from '@app/ui';
import { formatRecordDate, formatRecordDateTime } from '../reports/reportsUi';
import { isLabOrderMoving, orderNumber, orderTitle, slotShort, statusLabel, visitDay } from './labOrderUi';
import { useLabOrderTrack } from './useLabOrderTrack';

/** Done steps in green, the current one in the brand colour — as on the portal. */
export const DONE = { light: ['#1B8A4B', '#E6F6EC'], dark: ['#6FD3A0', '#173126'] } as const;
/** The home-collection teal, in light and dark. */
export const HOME_TONE = { light: ['#0F7B6C', '#E3F5F2'], dark: ['#5FD3C2', '#16302C'] } as const;
/** The lab's violet, for an order's test-tube mark. */
export const LAB_TONE = { light: ['#4B3FB0', '#E8E6FB'], dark: ['#C4BCFF', '#2A2650'] } as const;
/** The dark card the door code sits on — dark in both themes, so the code stands out. */
export const OTP_CARD = { ground: '#0A2A2D', label: '#9FDFE3', ink: '#FFFFFF', accent: '#2CCED6' } as const;

/**
 * Where the order stands, as a pill with a dot — green once the report is
 * ready, grey when cancelled, the brand colour while it is going.
 */
export const StatusChip = memo<{ order: LabOrder }>(function StatusChip({ order }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const status = order?.status ?? '';
  const [doneInk, doneTint] = theme.dark ? DONE.dark : DONE.light;
  const [ink, tint] =
    status === 'cancelled'
      ? [theme.colors.onSurfaceVariant, theme.colors.surfaceVariant]
      : status === 'report_ready' || status === 'completed'
        ? [doneInk, doneTint]
        : [theme.colors.onPrimaryContainer, theme.colors.primaryContainer];
  return (
    <View style={[styles.chip, { backgroundColor: tint }]}>
      {status === 'cancelled' ? (
        <Icon name="cancel" size={12} color={ink} />
      ) : (
        <View style={[styles.chipDot, { backgroundColor: ink }]} />
      )}
      <Text numberOfLines={1} style={[styles.chipText, { color: ink }]}>
        {statusLabel(order, t)}
      </Text>
    </View>
  );
});

/** The seven steps as short bars: done in green, the current one in the brand colour. */
export const StepBar = memo<{ order: LabOrder }>(function StepBar({ order }) {
  const theme = useTheme();
  const index = labOrderStepIndex(order);
  const done = theme.dark ? DONE.dark[0] : DONE.light[0];
  return (
    <View style={styles.bars}>
      {LAB_ORDER_STEPS.map((step, i) => (
        <View
          key={step?.key}
          style={[
            styles.bar,
            { backgroundColor: i < index ? done : i === index ? theme.colors.primary : theme.colors.outlineVariant },
          ]}
        />
      ))}
    </View>
  );
});

/** Two letters for a person's round mark: "Rafiq Kabir" → "RK". */
export const initialsOf = (name: string | null | undefined): string =>
  String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');

interface LabOrderCardProps {
  order: LabOrder;
  months: string[];
  onOpen: (order: LabOrder) => void;
}

/**
 * One order on the list. Still going: its tests, number and area, where it
 * stands, the day, the time and the door code, who collects (and how far, while
 * on the way), and what it comes to. Sample taken: a short card — where it
 * stands, and the report awaited. Done with: one quiet row.
 */
export const LabOrderCard = memo<LabOrderCardProps>(function LabOrderCard({ order, months, onOpen }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const going = isActiveLabOrder(order);
  const cancelled = order?.status === 'cancelled';
  const [labInk, labTint] = theme.dark ? LAB_TONE.dark : LAB_TONE.light;
  // On the way and not at the door yet: how far the collector is.
  const live = order?.status === 'on_the_way' && !hasCollectorArrived(order);
  const { track } = useLabOrderTrack(order?.orderId ?? 0, live);
  const eta = track?.live ? track?.etaMinutes ?? null : null;
  const title = orderTitle(order) || t('homeCollection.prescriptionOrder');

  if (!going) {
    const when = order?.preferredDate
      ? formatRecordDate(order?.preferredDate, months)
      : formatRecordDateTime(order?.createdAt, months);
    const meta = [orderNumber(order), when, order?.patientName, formatTaka(order?.totalAmount)].filter(Boolean).join(' · ');
    return (
      <Pressable
        onPress={() => onOpen(order)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          styles.pastCard,
          { backgroundColor: theme.colors.surface, opacity: pressed ? 0.92 : 1 },
        ]}
      >
        <View style={[styles.icon, styles.pastIcon, { backgroundColor: cancelled ? theme.colors.surfaceVariant : labTint }]}>
          <Icon name="test-tube" size={20} color={cancelled ? muted : labInk} />
        </View>
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.pastTitle, { color: theme.colors.onSurface }]}>
            {title}
          </Text>
          {meta ? (
            <Text numberOfLines={2} style={[styles.meta, { color: muted }]}>
              {meta}
            </Text>
          ) : null}
        </View>
        <StatusChip order={order} />
      </Pressable>
    );
  }

  // The visit is over (collected, at the lab, report out): no day, time, code or collector left
  // to show — the order, where it stands, and whether the report is still awaited.
  if (!isLabOrderMoving(order)) {
    const who = [orderNumber(order), order?.patientName].filter(Boolean).join(' · ');
    return (
      <Pressable
        onPress={() => onOpen(order)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.card,
          styles.pastCard,
          { backgroundColor: theme.colors.surface, opacity: pressed ? 0.92 : 1 },
        ]}
      >
        <View style={[styles.icon, styles.pastIcon, { backgroundColor: labTint }]}>
          <Icon name="test-tube" size={20} color={labInk} />
        </View>
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Text numberOfLines={1} style={[styles.pastTitle, styles.flex, { color: theme.colors.onSurface }]}>
              {title}
            </Text>
            <StatusChip order={order} />
          </View>
          {who ? (
            <Text numberOfLines={1} style={[styles.meta, { color: muted }]}>
              {who}
            </Text>
          ) : null}
          {isLabOrderReportReady(order) ? null : (
            <View style={styles.waitRow}>
              <Icon name="timer-sand" size={14} color={theme.colors.onPrimaryContainer} />
              <Text numberOfLines={1} style={[styles.waitText, { color: theme.colors.onPrimaryContainer }]}>
                {t('homeCollection.waitingReport')}
              </Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  }

  const day = visitDay(order?.preferredDate, months, t);
  const time = slotShort(order?.preferredTime, t);
  const otp = showsLabOrderOtp(order) ? order?.otp ?? '' : '';
  const where = [orderNumber(order), order?.zoneName].filter(Boolean).join(' · ');
  const collectorHint =
    eta !== null && eta >= 0 ? t('homeCollection.trackEta', { count: Math.round(eta) }) : t('homeCollection.yourCollector');

  return (
    <Pressable
      onPress={() => onOpen(order)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, { backgroundColor: theme.colors.surface, opacity: pressed ? 0.92 : 1 }]}
    >
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: labTint }]}>
          <Icon name="test-tube" size={22} color={labInk} />
        </View>
        <View style={styles.flex}>
          {/* The status shares the title's line only, so the code and the patient get the full width. */}
          <View style={styles.titleRow}>
            <Text numberOfLines={2} style={[styles.title, styles.flex, { color: theme.colors.onSurface }]}>
              {title}
            </Text>
            <StatusChip order={order} />
          </View>
          {where ? (
            <Text numberOfLines={1} style={[styles.where, { color: theme.colors.onPrimaryContainer }]}>
              {where}
            </Text>
          ) : null}
          {order?.patientName ? (
            <Text numberOfLines={1} style={[styles.meta, { color: muted }]}>
              {order?.patientName}
            </Text>
          ) : null}
        </View>
      </View>

      {day || time || otp ? (
        <View style={styles.tiles}>
          {day ? (
            <View style={[styles.tile, styles.tileDay, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text style={[styles.tileLabel, { color: muted }]}>{t('homeCollection.date')}</Text>
              <Text numberOfLines={2} style={[styles.tileValue, { color: theme.colors.onSurface }]}>
                {day}
              </Text>
            </View>
          ) : null}
          {time ? (
            <View style={[styles.tile, styles.tileTime, { backgroundColor: theme.colors.surfaceVariant }]}>
              <Text style={[styles.tileLabel, { color: muted }]}>{t('homeCollection.time')}</Text>
              <Text numberOfLines={2} style={[styles.tileValue, { color: theme.colors.onSurface }]}>
                {time}
              </Text>
            </View>
          ) : null}
          {otp ? (
            <View style={[styles.tile, styles.tileOtp, { backgroundColor: OTP_CARD.ground }]}>
              <Text style={[styles.tileLabel, { color: OTP_CARD.label }]}>{t('homeCollection.otp')}</Text>
              <Text numberOfLines={1} style={[styles.otp, { color: OTP_CARD.ink }]}>
                {otp}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {order?.collectorName && !cancelled ? (
        <View style={styles.collector}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.secondary }]}>
            <Text style={[styles.avatarText, { color: theme.colors.onSecondary }]}>{initialsOf(order?.collectorName)}</Text>
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.collectorName, { color: theme.colors.onSurface }]}>
              {order?.collectorName}
            </Text>
            <Text numberOfLines={1} style={[styles.meta, { color: muted }]}>
              {collectorHint}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={[styles.foot, { borderTopColor: theme.colors.outlineVariant }]}>
        <View style={styles.flex}>
          <Text style={[styles.footLabel, { color: muted }]}>
            {isLabOrderMoving(order) ? t('homeCollection.totalCash') : t('homeCollection.total')}
          </Text>
          <Text style={[styles.footTotal, { color: theme.colors.onSurface }]}>{formatTaka(order?.totalAmount)}</Text>
        </View>
        <View style={styles.footAction}>
          <Text style={[styles.footActionText, { color: theme.colors.onPrimaryContainer }]}>
            {live ? t('homeCollection.liveTrack') : t('homeCollection.details')}
          </Text>
          <Icon name="chevron-right" size={18} color={theme.colors.onPrimaryContainer} />
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 1,
    maxWidth: 150,
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  chipText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11.5,
    flexShrink: 1,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  card: {
    borderRadius: 18,
    padding: 16,
    gap: 14,
    ...cardOutline,
  },
  pastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  title: {
    fontFamily: fontFamilies.bold,
    fontSize: 15.5,
  },
  pastTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  waitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  waitText: {
    flexShrink: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
  where: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
    marginTop: 3,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  tiles: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 3,
  },
  tileDay: {
    flex: 1,
  },
  tileTime: {
    flex: 1.25,
  },
  tileOtp: {
    minWidth: 76,
  },
  tileLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 11,
  },
  tileValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 13.5,
  },
  otp: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    letterSpacing: 2,
  },
  collector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  collectorName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    paddingTop: 12,
  },
  footLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  footTotal: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    marginTop: 2,
  },
  footAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  footActionText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13.5,
  },
});

export default LabOrderCard;
