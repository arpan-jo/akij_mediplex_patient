import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import { CollectorJob } from '@app/core';
import { fontFamilies } from '@app/ui';
import LiveMap, { LiveMapPoint } from '../../components/LiveMap';
import { JobListCard } from './CollectorJobRow';
import { collectorStatusLabel, distanceText, slotText, whoOf } from './collectorUi';

const isPinned = (job: CollectorJob | null | undefined) =>
  job?.lat !== null && job?.lat !== undefined && job?.lng !== null && job?.lng !== undefined;

interface CollectorRouteTabProps {
  /** Today's visits still to make (assigned or on the way), in the server's order. */
  visits: CollectorJob[];
  here: { lat: number; lng: number } | null;
  onOpenJob: (job: CollectorJob) => void;
}

/**
 * The day's route: today's visits on the map, numbered as in the list under
 * it, and "you". A visit whose patient shared no pin is on the list only.
 */
export const CollectorRouteTab = memo<CollectorRouteTabProps>(function CollectorRouteTab({ visits, here, onOpenJob }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const pinned = visits.filter(job => isPinned(job)).length;
  const points: LiveMapPoint[] = [
    ...visits
      .map((job, index) => ({ job, index }))
      .filter(({ job }) => isPinned(job))
      .map(({ job, index }) => ({
        id: job?.orderId,
        lat: job?.lat ?? 0,
        lng: job?.lng ?? 0,
        label: [String(index + 1), job?.patientName || job?.orderCode, slotText(job?.slot)].filter(Boolean).join(' · '),
        tone: 'brand' as const,
      })),
    ...(here ? [{ lat: here.lat, lng: here.lng, label: t('map.you'), tone: 'emerald' as const }] : []),
  ];

  return (
    <View style={styles.page}>
      <LiveMap points={points} showRecenter={points.length > 0} height={280} style={styles.map} />
      {visits.length ? (
        <JobListCard>
          {visits.map((job, index) => {
            const onTheWay = job?.status === 'on_the_way';
            const meta = [slotText(job?.slot), job?.zoneName, distanceText(here, job)].filter(Boolean).join(' · ');
            const tags = [
              onTheWay ? { text: collectorStatusLabel(job, t), color: theme.colors.onPrimaryContainer } : null,
              !isPinned(job) ? { text: t('collector.notOnMap'), color: muted } : null,
            ].filter(Boolean) as { text: string; color: string }[];
            return (
              <Pressable
                key={`route-${job?.orderId}`}
                onPress={() => onOpenJob(job)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  index > 0 ? { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant } : null,
                  { backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
                ]}
              >
                <View style={[styles.number, { backgroundColor: onTheWay ? theme.colors.primary : theme.colors.surfaceVariant }]}>
                  <Text style={[styles.numberText, { color: onTheWay ? theme.colors.onPrimary : theme.colors.onSurface }]}>
                    {index + 1}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={[styles.name, { color: theme.colors.onSurface }]}>
                    {whoOf(job)}
                  </Text>
                  <Text numberOfLines={2} style={[styles.meta, { color: muted }]}>
                    {meta}
                    {tags.map((tag, at) => (
                      <Text key={tag.text} style={[styles.meta, styles.strong, { color: tag.color }]}>
                        {`${meta || at > 0 ? ' · ' : ''}${tag.text}`}
                      </Text>
                    ))}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={18} color={muted} />
              </Pressable>
            );
          })}
        </JobListCard>
      ) : (
        <Text style={[styles.hint, { color: muted }]}>{t('collector.noVisitsToday')}</Text>
      )}
      {visits.length && pinned < visits.length ? (
        <Text style={[styles.hint, { color: muted }]}>
          {pinned ? t('collector.someUnpinned', { count: visits.length - pinned }) : t('collector.noPins')}
        </Text>
      ) : null}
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
  map: {
    borderRadius: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12.5,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  strong: {
    fontFamily: fontFamilies.semibold,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 18,
    marginHorizontal: 4,
  },
});

export default CollectorRouteTab;
