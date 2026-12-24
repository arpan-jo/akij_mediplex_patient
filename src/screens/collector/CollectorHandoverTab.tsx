import React, { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CollectorJob, formatTaka } from '@app/core';
import { cardOutline, CustomDialog, fontFamilies, useAppTheme } from '@app/ui';
import { formatRecordTime } from '../patient/reports/reportsUi';
import CollectorButton from './CollectorButton';
import { COLLECTOR_HERO, COLLECTOR_WARN, JobListCard } from './CollectorJobRow';
import { HANDOVER_LIMIT_MIN, HandoverSummary, dayCounts, shortCode } from './collectorUi';
import type { CollectorActions } from './useCollectorActions';

interface CollectorHandoverTabProps {
  /** Collected, not yet handed over — any day. */
  toHandOver: CollectorJob[];
  handover: HandoverSummary;
  counts: ReturnType<typeof dayCounts>;
  actions: CollectorActions;
  onOpenJob: (job: CollectorJob) => void;
}

/**
 * Handing the samples and the cash to the branch, as the portal's handover
 * tab: what is to go (and how long the oldest sample has waited — amber,
 * then red past two hours), one button that asks first, and the day's tally.
 */
export const CollectorHandoverTab = memo<CollectorHandoverTabProps>(function CollectorHandoverTab({
  toHandOver,
  handover,
  counts,
  actions,
  onOpenJob,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onSecondary;
  const [warnInk, warnTint] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const [confirming, setConfirming] = useState(false);
  const oldest = handover?.oldestMinutes ?? null;
  const late = oldest !== null && oldest > HANDOVER_LIMIT_MIN;

  const confirm = useCallback(async () => {
    const result = await actions.handover();
    if (result) setConfirming(false);
  }, [actions]);

  const tally = (items: { key: string; label: string; value: number }[], divided = false) => (
    <View style={[styles.tallyRow, divided ? [styles.tallyDivided, { borderTopColor: theme.colors.outlineVariant }] : null]}>
      {items.map(item => (
        <View key={item.key} style={styles.tallyCell}>
          <Text style={[styles.tallyValue, { color: theme.colors.onSurface }]}>{item.value}</Text>
          {/* Two lines, not shrunk: "Paid, no cash" is wider than a third of a 360 dp phone. */}
          <Text numberOfLines={2} style={[styles.tallyLabel, { color: muted }]}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.page}>
      <View style={[styles.summary, { backgroundColor: theme.colors.secondary }]}>
        <Text style={[styles.caption, { color: COLLECTOR_HERO.muted }]}>{t('collector.samplesToHandOver')}</Text>
        <View style={styles.summaryRow}>
          {[
            { key: 'tubes', label: t('collector.tubes'), value: String(handover?.tubes ?? 0) },
            { key: 'orders', label: t('collector.orders'), value: String(handover?.orders ?? 0) },
            { key: 'cash', label: t('collector.cashInHand'), value: formatTaka(handover?.cash ?? 0) },
          ].map(stat => (
            <View key={stat.key} style={styles.summaryCell}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.summaryValue, { color: ink }]}>
                {stat.value}
              </Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.summaryLabel, { color: COLLECTOR_HERO.muted }]}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>
        {oldest !== null ? (
          <View style={[styles.notice, { backgroundColor: late ? theme.colors.errorContainer : warnTint }]}>
            <Icon name="timer-sand" size={16} color={late ? theme.colors.onErrorContainer : warnInk} />
            <Text style={[styles.noticeText, { color: late ? theme.colors.onErrorContainer : warnInk }]}>
              {t('collector.oldestSample', {
                ago:
                  oldest < 60
                    ? t('collector.minutes', { count: oldest })
                    : t('collector.hoursMinutes', { h: Math.floor(oldest / 60), m: oldest % 60 }),
              })}
            </Text>
          </View>
        ) : null}
      </View>

      {toHandOver.length ? (
        <JobListCard>
          {toHandOver.map((job, index) => (
            <Pressable
              key={`ho-${job?.orderId}`}
              onPress={() => onOpenJob(job)}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                index > 0 ? { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant } : null,
                { backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
              ]}
            >
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.rowTitle, { color: theme.colors.onSurface }]}>
                  {[shortCode(job), job?.patientName].filter(Boolean).join(' · ')}
                </Text>
                <Text style={[styles.hint, { color: muted }]}>
                  {[
                    job?.collectedAt ? t('collector.collectedAt', { time: formatRecordTime(job.collectedAt) }) : '',
                    t('collector.tubeCount', { count: Math.max(1, job?.tubes?.length ?? 0) }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {(job?.cashCollected ?? 0) > 0 ? (
                <Text style={[styles.amount, { color: theme.colors.onSurface }]}>{formatTaka(job?.cashCollected ?? 0)}</Text>
              ) : null}
            </Pressable>
          ))}
        </JobListCard>
      ) : (
        <View style={[styles.quiet, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.hint, { color: muted }]}>{t('collector.nothingToHandOver')}</Text>
        </View>
      )}

      {(handover?.orders ?? 0) > 0 ? (
        <View style={styles.handover}>
          <CollectorButton
            size="lg"
            icon="hand-coin-outline"
            label={t('collector.handOverButton', {
              tubes: t('collector.tubeCount', { count: handover?.tubes ?? 0 }),
              cash: formatTaka(handover?.cash ?? 0),
            })}
            onPress={() => setConfirming(true)}
            disabled={actions.isBusy()}
          />
          <Text style={[styles.hint, styles.center, { color: muted }]}>{t('collector.handoverButtonHint')}</Text>
        </View>
      ) : null}

      <View style={[styles.tally, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.tallyTitle, { color: muted }]}>{t('collector.todaysTally')}</Text>
        {tally([
          { key: 'paidCash', label: t('collector.cashOrders'), value: counts?.paidCash ?? 0 },
          { key: 'paidNoCash', label: t('collector.paidNoCashShort'), value: counts?.paidNoCash ?? 0 },
          { key: 'handedOver', label: t('collector.handedOverTodayShort'), value: counts?.handedOver ?? 0 },
        ])}
        {tally(
          [
            { key: 'visits', label: t('collector.visitsToday'), value: counts?.visits ?? 0 },
            { key: 'collected', label: t('collector.collected'), value: counts?.collected ?? 0 },
            { key: 'left', label: t('collector.left'), value: counts?.left ?? 0 },
          ],
          true,
        )}
      </View>

      <CustomDialog
        visible={confirming}
        title={t('collector.handoverTitle')}
        icon="hand-coin-outline"
        message={`${t('collector.handoverConfirm')}\n\n${t('collector.handoverTable', {
          orders: handover?.orders ?? 0,
          tubes: handover?.tubes ?? 0,
          cash: formatTaka(handover?.cash ?? 0),
        })}\n\n${t('collector.handoverDeposit')}`}
        confirmText={t('collector.handoverOk')}
        cancelText={t('common.cancel')}
        loading={actions.isBusy('handover')}
        onConfirm={confirm}
        onDismiss={() => {
          if (!actions.isBusy('handover')) setConfirming(false);
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    gap: 2,
  },
  page: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  summary: {
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryCell: {
    flex: 1,
    gap: 2,
  },
  summaryValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 24,
  },
  summaryLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  amount: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  quiet: {
    borderRadius: 16,
    padding: 14,
    ...cardOutline,
  },
  handover: {
    gap: 8,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  center: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 17,
  },
  tally: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    marginTop: 4,
    ...cardOutline,
  },
  tallyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  tallyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tallyDivided: {
    borderTopWidth: 1,
    paddingTop: 10,
  },
  tallyCell: {
    flex: 1,
    gap: 2,
  },
  tallyValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
  },
  tallyLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
});

export default CollectorHandoverTab;
