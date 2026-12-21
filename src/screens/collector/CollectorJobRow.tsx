import React, { memo, ReactNode } from 'react';
import { Linking, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import { CollectorJob, formatTaka, fromISODate } from '@app/core';
import { cardOutline, fontFamilies } from '@app/ui';
import { collectorStatusLabel, jobClock, whoOf } from './collectorUi';

/** Green for done, amber for a missed day or a wait. [ink, tint] per theme. */
export const COLLECTOR_DONE = { light: ['#1B8A4B', '#E6F6EC'], dark: ['#6FD3A0', '#173126'] } as const;
export const COLLECTOR_WARN = { light: ['#8A5A00', '#FEF3E0'], dark: ['#F5C26B', '#3A2E14'] } as const;
/** Captions and glass on the deep-teal blocks (the jobs header, the handover summary) — the same on both themes. */
export const COLLECTOR_HERO = {
  muted: '#B5F1F4',
  glass: 'rgba(255,255,255,0.08)',
  glassStrong: 'rgba(255,255,255,0.12)',
  track: 'rgba(255,255,255,0.28)',
} as const;

/** Opens a phone link; a phone that cannot is told nothing — the button only offers. */
export const openLink = (url: string) => {
  if (!url) return;
  Linking.openURL(url).catch((error: any) => console.log('open link error ==>', error?.message));
};

/** A white card holding a run of rows, a hairline between them. */
export const JobListCard = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.colors.surface }, style]}>{children}</View>;
};

interface CollectorJobRowProps {
  job: CollectorJob;
  months: string[];
  /** Past its day and still not visited. */
  missed?: boolean;
  /** A collected one: when, the bill, and whether it waits for handover. */
  done?: boolean;
  /** Not the first row of its card: a hairline above it. */
  divided?: boolean;
  onOpen: (job: CollectorJob) => void;
}

/**
 * One job on the collector's list: the time in a box (the slot's start, or
 * when it was collected), who, then the area, the tests and how it is paid —
 * or, once collected, the bill and whether it still waits for handover. The
 * whole row opens the job.
 */
export const CollectorJobRow = memo<CollectorJobRowProps>(function CollectorJobRow({
  job,
  months,
  missed,
  done,
  divided,
  onOpen,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;
  const [warnInk, warnTint] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const onTheWay = job?.status === 'on_the_way';
  const time = jobClock(job, done);
  const visit = !done && job?.visitDate ? fromISODate(job.visitDate) : null;
  // A visit with no booked slot (the patient's own window) shows its day instead.
  const date = !time && visit ? visit : null;
  // A job going or waiting from another day than today says which day, or "8:00 AM" reads as today's.
  // A missed one has the day in its heading already.
  const otherDay =
    time && visit && !missed && visit.toDateString() !== new Date().toDateString()
      ? `${visit.getDate()} ${months?.[visit.getMonth()] ?? ''}`.trim()
      : '';
  const plain = !done && !missed && !onTheWay;
  const boxInk = done ? doneInk : missed ? warnInk : onTheWay ? theme.colors.onPrimaryContainer : theme.colors.onSurface;
  const boxTint = done ? doneTint : missed ? warnTint : onTheWay ? theme.colors.primaryContainer : theme.colors.surfaceVariant;
  const tests = job?.tests?.length ?? 0;
  // As the portal says it: a cash order shows its amount, anything else "Paid".
  const pay = job?.paymentMethod === 'cash' ? t('collector.cashAmount', { amount: formatTaka(job?.amount) }) : t('collector.paid');
  const handoverDue = !!done && job?.status === 'collected' && !job?.handoverAt;
  const doneState = !done
    ? ''
    : job?.status === 'collected'
      ? job?.handoverAt
        ? t('collector.handedOverShort')
        : ''
      : collectorStatusLabel(job, t);
  const meta = done
    ? [job?.billCode ? `${t('collector.bill')} ${job.billCode}` : '', doneState].filter(Boolean).join(' · ')
    : [otherDay, job?.zoneName, tests ? t('collector.testCount', { count: tests }) : '', pay].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={() => onOpen?.(job)}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        divided ? { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant } : null,
        { backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
      ]}
    >
      <View style={[styles.timeBox, { backgroundColor: boxTint }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.time, { color: boxInk }]}>
          {time ? time.clock : date ? String(date.getDate()) : '—'}
        </Text>
        {time || date ? (
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.part, { color: plain ? muted : boxInk }]}>
            {time ? t(`collector.dayPart.${time.part}`) : months?.[date?.getMonth() ?? 0] ?? ''}
          </Text>
        ) : null}
      </View>
      <View style={styles.flex}>
        <Text
          numberOfLines={1}
          style={[styles.who, { color: theme.colors.onSurface, fontFamily: onTheWay ? fontFamilies.bold : fontFamilies.semibold }]}
        >
          {whoOf(job)}
        </Text>
        {meta || handoverDue ? (
          <Text numberOfLines={2} style={[styles.meta, { color: muted }]}>
            {meta}
            {handoverDue ? (
              <Text style={[styles.meta, styles.strong, { color: warnInk }]}>
                {`${meta ? ' · ' : ''}${t('collector.toHandOver')}`}
              </Text>
            ) : null}
          </Text>
        ) : null}
        {!done && (job?.fasting?.length ?? 0) > 0 ? (
          <View style={[styles.chip, { backgroundColor: warnTint }]}>
            <Text style={[styles.chipText, { color: warnInk }]}>{t('collector.fasting')}</Text>
          </View>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color={muted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    gap: 3,
  },
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    ...cardOutline,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  timeBox: {
    width: 52,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  time: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  part: {
    fontFamily: fontFamilies.regular,
    fontSize: 10.5,
  },
  who: {
    fontSize: 14.5,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  strong: {
    fontFamily: fontFamilies.semibold,
  },
  chip: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  chipText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
  },
});

export default CollectorJobRow;
