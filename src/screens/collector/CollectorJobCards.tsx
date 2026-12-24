import React, { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { CollectorJob } from '@app/core';
import { CustomInput, fontFamilies } from '@app/ui';
import { formatRecordTime } from '../patient/reports/reportsUi';
import CollectorButton from './CollectorButton';
import { slotText, visitDayText, whoOf } from './collectorUi';

interface NewJobCardProps {
  job: CollectorJob;
  months: string[];
  /** "1.8 km" from here; '' when either point is unknown. */
  distance: string;
  /** This job's step is out (the spinner). */
  busy: boolean;
  /** Any step is out, here or on another screen — one at a time. */
  disabled?: boolean;
  onAccept: (job: CollectorJob) => void;
  onReject: (job: CollectorJob, reason: string) => void;
}

/** Area · day · slot · tests — the line under the name on both cards. */
const whereWhen = (job: CollectorJob, months: string[], t: (key: string, options?: Record<string, unknown>) => string, distance = '') =>
  [
    job?.zoneName,
    distance,
    visitDayText(job?.visitDate, months, { today: t('collector.group.today'), tomorrow: t('collector.group.tomorrow') }),
    slotText(job?.slot),
    t('collector.testCount', { count: job?.tests?.length ?? 0 }),
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * A job the desk gave me, waiting for a yes or no — the portal's NEW card.
 * Saying no asks why first; the job then goes back to every collector.
 */
export const NewJobCard = memo<NewJobCardProps>(function NewJobCard({
  job,
  months,
  distance,
  busy,
  disabled = false,
  onAccept,
  onReject,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const assigned = formatRecordTime(job?.assignedAt);

  return (
    <View style={[styles.newCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
      <View style={styles.head}>
        <View style={[styles.chip, { backgroundColor: theme.colors.primary }]}>
          <Text style={[styles.chipText, { color: theme.colors.onPrimary }]}>{t('collector.givenToYou')}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.small, styles.flex, { color: muted }]}>
          {[assigned, distance].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View style={styles.texts}>
        <Text style={[styles.whoLarge, { color: theme.colors.onSurface }]}>{whoOf(job)}</Text>
        <Text style={[styles.meta, { color: muted }]}>{whereWhen(job, months, t)}</Text>
      </View>
      {rejecting ? (
        <CustomInput
          label={t('collector.rejectWhy')}
          value={reason}
          onChangeText={text => setReason(String(text ?? '').slice(0, 300))}
          compact
        />
      ) : null}
      <View style={styles.actions}>
        {rejecting ? (
          <>
            <CollectorButton
              tone="outline"
              label={t('common.back')}
              onPress={() => setRejecting(false)}
              disabled={busy || disabled}
              style={styles.minor}
            />
            <CollectorButton
              tone="danger"
              label={t('collector.confirmReject')}
              onPress={() => onReject?.(job, reason.trim())}
              disabled={disabled || !reason.trim()}
              loading={busy}
              style={styles.major}
            />
          </>
        ) : (
          <>
            <CollectorButton
              tone="outline"
              label={t('collector.reject')}
              onPress={() => setRejecting(true)}
              disabled={busy || disabled}
              style={styles.minor}
            />
            <CollectorButton
              tone="primary"
              label={t('collector.accept')}
              onPress={() => onAccept?.(job)}
              disabled={disabled}
              loading={busy}
              style={styles.major}
            />
          </>
        )}
      </View>
      {!rejecting ? <Text style={[styles.small, { color: muted }]}>{t('collector.rejectNote')}</Text> : null}
    </View>
  );
});

interface OpenJobCardProps {
  job: CollectorJob;
  months: string[];
  distance: string;
  busy: boolean;
  disabled: boolean;
  onClaim: (job: CollectorJob) => void;
}

/** A job nobody has taken yet, in my areas — the first to take it gets it. */
export const OpenJobCard = memo<OpenJobCardProps>(function OpenJobCard({ job, months, distance, busy, disabled, onClaim }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.openCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
      <View style={[styles.flex, styles.texts]}>
        <Text style={[styles.who, { color: theme.colors.onSurface }]}>{whoOf(job)}</Text>
        <Text style={[styles.small, { color: theme.colors.onSurfaceVariant }]}>{whereWhen(job, months, t, distance)}</Text>
      </View>
      <CollectorButton
        tone="dark"
        size="sm"
        label={t('collector.take')}
        onPress={() => onClaim?.(job)}
        disabled={disabled}
        loading={busy}
        style={styles.take}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  newCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  openCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  chipText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11.5,
  },
  texts: {
    gap: 3,
  },
  whoLarge: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  who: {
    fontFamily: fontFamilies.bold,
    fontSize: 14.5,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  small: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  minor: {
    flex: 1,
  },
  major: {
    flex: 1.4,
  },
  take: {
    paddingHorizontal: 18,
  },
});
