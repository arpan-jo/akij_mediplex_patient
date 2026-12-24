import React, { memo, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import { CollectorJob, CollectorJobs, formatLongDate } from '@app/core';
import { cardOutline, fontFamilies } from '@app/ui';
import { formatRecordTime } from '../patient/reports/reportsUi';
import { NewJobCard, OpenJobCard } from './CollectorJobCards';
import CollectorJobRow, { COLLECTOR_DONE, COLLECTOR_WARN, JobListCard } from './CollectorJobRow';
import { VisitGroup, VisitRow, byCollectedDay, distanceText, visitBlocks } from './collectorUi';
import type { CollectorActions } from './useCollectorActions';

const GROUP_KEY: Record<VisitGroup, string> = {
  onTheWay: 'collector.group.onTheWay',
  missed: 'collector.group.missed',
  today: 'collector.group.today',
  tomorrow: 'collector.group.tomorrow',
  later: 'collector.group.later',
  noDate: 'collector.group.noDate',
};

/** Earlier jobs shown before "Show more", as on the portal. */
const EARLIER_SHOWN = 10;

/** "To visit · 3" — a heading and its count. */
const counted = (label: string, count: number) => `${label} · ${count}`;

interface CollectorJobsTabProps {
  data: CollectorJobs | null;
  fresh: CollectorJob[];
  ahead: VisitRow[];
  waiting: CollectorJob[];
  done: { today: CollectorJob[]; earlier: CollectorJob[] };
  /** Collected samples still to hand over. */
  handoverOrders: number;
  months: string[];
  here: { lat: number; lng: number } | null;
  onDuty: boolean;
  readAt: number | null;
  isRefreshing: boolean;
  actions: CollectorActions;
  onRefresh: () => void;
  onOpenJob: (job: CollectorJob) => void;
  onClaim: (job: CollectorJob) => void;
  onHandover: () => void;
}

/**
 * The collector's jobs, in the portal's order: new ones from the desk to
 * accept or return, the visits ahead by group (on the way, missed, today,
 * tomorrow, later), those waiting for the desk, open ones to take, what was
 * collected today, and earlier collections by day.
 */
export const CollectorJobsTab = memo<CollectorJobsTabProps>(function CollectorJobsTab({
  data,
  fresh,
  ahead,
  waiting,
  done,
  handoverOrders,
  months,
  here,
  onDuty,
  readAt,
  isRefreshing,
  actions,
  onRefresh,
  onOpenJob,
  onClaim,
  onHandover,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const teal = theme.colors.onPrimaryContainer;
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;
  const [warnInk] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const [showAllEarlier, setShowAllEarlier] = useState(false);
  const open = data?.open ?? [];
  const blocks = useMemo(() => visitBlocks(ahead), [ahead]);

  // Earlier collections, each day under its heading ("Yesterday", "2 Dec 2026").
  const earlierBlocks = useMemo(() => {
    const words = {
      today: t('collector.group.today'),
      yesterday: t('collector.group.yesterday'),
      noDate: t('collector.group.noDate'),
    };
    const shown = showAllEarlier ? done.earlier : done.earlier.slice(0, EARLIER_SHOWN);
    return byCollectedDay(shown, months, words).reduce<{ heading: string; jobs: CollectorJob[] }[]>((list, row) => {
      if (row?.heading !== null || !list.length) list.push({ heading: row?.heading ?? '', jobs: [row.job] });
      else list[list.length - 1].jobs.push(row.job);
      return list;
    }, []);
  }, [done.earlier, showAllEarlier, months, t]);

  const label = (text: string, color: string) => <Text style={[styles.label, { color }]}>{text}</Text>;

  const rows = (jobs: CollectorJob[], options: { done?: boolean; missed?: boolean } = {}) => (
    <JobListCard>
      {jobs.map((job, index) => (
        <CollectorJobRow
          key={`${options.done ? 'done' : 'job'}-${job?.orderId}`}
          job={job}
          months={months}
          done={options.done}
          missed={options.missed}
          divided={index > 0}
          onOpen={onOpenJob}
        />
      ))}
    </JobListCard>
  );

  return (
    <View style={styles.page}>
      {fresh.map(job => (
        <NewJobCard
          key={`new-${job?.orderId}`}
          job={job}
          months={months}
          distance={distanceText(here, job)}
          busy={actions.isBusy(undefined, job?.orderId)}
          disabled={actions.isBusy()}
          onAccept={actions.accept}
          onReject={actions.reject}
        />
      ))}

      <View style={styles.section}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>{counted(t('collector.toVisit'), ahead.length)}</Text>
          <Pressable
            onPress={onRefresh}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('collector.refresh')}
            style={styles.checked}
          >
            <Text style={[styles.checkedText, { color: muted }]}>
              {readAt ? t('collector.checkedAt', { time: formatRecordTime(new Date(readAt).toISOString()) }) : t('collector.refresh')}
            </Text>
            {isRefreshing ? <ActivityIndicator size={14} color={teal} /> : <Icon name="refresh" size={16} color={teal} />}
          </Pressable>
        </View>
        {blocks.map(block => (
          <View key={`${block.group}-${block.day}`} style={styles.block}>
            {label(
              block.day ? `${t(GROUP_KEY[block.group])} · ${formatLongDate(block.day, months)}` : t(GROUP_KEY[block.group]),
              block.group === 'onTheWay' ? teal : block.group === 'missed' ? warnInk : muted,
            )}
            {rows(block.jobs, { missed: block.group === 'missed' })}
          </View>
        ))}
        {!ahead.length && !fresh.length ? (
          <View style={[styles.empty, { backgroundColor: theme.colors.surface }]}>
            <View style={[styles.emptyIcon, { backgroundColor: doneTint }]}>
              <Icon name="checkmark" size={20} color={doneInk} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>{t('collector.nothingToVisit')}</Text>
              <Text style={[styles.hint, { color: muted }]}>{onDuty ? t('collector.jobsAppear') : t('collector.turnOnDuty')}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {waiting.length ? (
        <View style={styles.block}>
          {label(counted(t('collector.waitingDesk'), waiting.length), warnInk)}
          {rows(waiting)}
        </View>
      ) : null}

      {open.length ? (
        <View style={styles.block}>
          {label(`${counted(t('collector.openJobs'), open.length)} · ${t('collector.openFirstTakes')}`, muted)}
          {open.map(job => (
            <OpenJobCard
              key={`open-${job?.orderId}`}
              job={job}
              months={months}
              distance={distanceText(here, job)}
              busy={actions.isBusy('claim', job?.orderId)}
              disabled={actions.isBusy()}
              onClaim={onClaim}
            />
          ))}
        </View>
      ) : null}

      {done.today.length ? (
        <View style={styles.block}>
          <View style={styles.labelRow}>
            {label(counted(t('collector.collectedToday'), done.today.length), doneInk)}
            {handoverOrders > 0 ? (
              <Pressable onPress={onHandover} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.link, { color: teal }]}>{t('collector.toHandOverCount', { count: handoverOrders })}</Text>
              </Pressable>
            ) : null}
          </View>
          {rows(done.today, { done: true })}
        </View>
      ) : null}

      {done.earlier.length ? (
        <View style={styles.section}>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>
            {counted(t('collector.previousJobs'), done.earlier.length)}
          </Text>
          {earlierBlocks.map((block, index) => (
            <View key={`earlier-${index}-${block.heading}`} style={styles.block}>
              {block.heading ? label(block.heading, muted) : null}
              {rows(block.jobs, { done: true })}
            </View>
          ))}
          {!showAllEarlier && done.earlier.length > EARLIER_SHOWN ? (
            <Pressable
              onPress={() => setShowAllEarlier(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.more, { backgroundColor: theme.colors.primaryContainer, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.moreText, { color: teal }]}>{t('collector.showMore', { count: done.earlier.length })}</Text>
              <Icon name="chevron-down" size={18} color={teal} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  page: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  section: {
    gap: 12,
  },
  block: {
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginHorizontal: 4,
  },
  title: {
    flexShrink: 1,
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  checked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkedText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    flexShrink: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    marginHorizontal: 4,
  },
  link: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
    marginRight: 4,
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 14,
    ...cardOutline,
  },
  emptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  moreText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
});

export default CollectorJobsTab;
