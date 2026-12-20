import React, { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Svg, { Circle } from 'react-native-svg';
import {
  MEDICINE_REMINDER_CHANNEL_ID,
  MedicineSlot,
  TodayMedicine,
  medicineCourse,
  to12Hour,
} from '@app/core';
import { fontFamilies } from '@app/ui';
import { useReminderPermission } from '../../../hooks/useReminderPermission';
import { doseKey, useTodayMedicines } from './useTodayMedicines';
import ReminderNote from './ReminderNote';
import TodaySlots, { TONE } from './TodaySlots';
import ReminderTimesSheet from './ReminderTimesSheet';

const SLOT_LOOK: Record<
  MedicineSlot,
  { icon: string; color: string; tint: string }
> = {
  morning: { icon: 'weather-sunny', color: '#D97706', tint: '#FEF3C7' },
  afternoon: {
    icon: 'weather-partly-cloudy',
    color: '#0284C7',
    tint: '#E0F2FE',
  },
  evening: { icon: 'weather-sunset', color: '#EA580C', tint: '#FFEDD5' },
  night: { icon: 'weather-night', color: '#6366F1', tint: '#E0E7FF' },
};

const DONE = '#16A34A';

/** The progress ring, Home's and the full list's. */
const RING = 52;
const RING_STROKE = 5;
const RING_RADIUS = (RING - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** 'HH:mm' as minutes since midnight; 0 for anything else. */
const minutesOf = (hhmm?: string) => {
  const [h, m] = String(hhmm ?? '').split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};

/** Today in a line, for a summary elsewhere on the page (the home screen's). */
export interface TodayMedicinesSummary {
  total: number;
  taken: number;
  /** The next slot with a dose still to take, now or later today; null when none is to come. */
  next: { slot: MedicineSlot; time: string } | null;
}

interface TodayMedicinesPanelProps {
  /** One family member's medicines; null for everyone's. */
  patientCode?: string | null;
  /** Shown in the header when a member is chosen. */
  patientName?: string | null;
  /** Told today's summary whenever it changes; null while loading or with nothing today. */
  onSummary?: (summary: TodayMedicinesSummary | null) => void;
  /**
   * Home's short form: no title of its own (the page's heading names it), the
   * next dose in the header, and each dose in two lines, the long slots cut short.
   */
  compact?: boolean;
}

/** The portal's Today's Medicines panel. */
export const TodayMedicinesPanel = memo<TodayMedicinesPanelProps>(
  function TodayMedicinesPanel({ patientCode, patientName, onSummary, compact = false }) {
    const theme = useTheme();
    const { t } = useTranslation();
    const today = useTodayMedicines(patientCode || null);
    const reminders = useReminderPermission(MEDICINE_REMINDER_CHANNEL_ID);
    const [showSettings, setShowSettings] = useState(false);
    const muted = theme.colors.onSurfaceVariant;

    // The patient's name on each medicine only tells something when the list
    // covers more than one person (a family member's with the patient's own).
    const severalPeople = useMemo(
      () =>
        new Set(
          (today.medicines ?? [])
            .map(item => item?.patientCode || item?.patientName)
            .filter(Boolean),
        ).size > 1,
      [today.medicines],
    );

    // The next slot still to take: due now or later today, not one already
    // past; the earliest by the patient's own times.
    const nextSlot = today.isLoading
      ? null
      : today.groups
          .filter(
            group =>
              today.slotState(group.slot) !== 'past' &&
              group.medicines.some(
                item => !today.log?.[doseKey(item?.prescriptionId, group.slot)],
              ),
          )
          .sort(
            (a, b) =>
              minutesOf(today.slotTimes?.[a.slot]) -
              minutesOf(today.slotTimes?.[b.slot]),
          )[0]?.slot ?? null;
    const nextTime = nextSlot ? today.slotTimes?.[nextSlot] ?? '' : '';
    const hasMedicines = !today.isLoading && today.medicines.length > 0;
    useEffect(() => {
      if (!onSummary) return;
      onSummary(
        hasMedicines
          ? {
              total: today.totalDoses,
              taken: today.takenDoses,
              next: nextSlot ? { slot: nextSlot, time: nextTime } : null,
            }
          : null,
      );
    }, [onSummary, hasMedicines, today.totalDoses, today.takenDoses, nextSlot, nextTime]);

    /**
     * Which days the dose is for and how long the course has left, by the
     * same rules the reminders follow: "Once a week (Tuesday) · Until 26 May",
     * "Every day · 12 days left". The web's panel does not say this.
     */
    const courseLine = (item: TodayMedicine): string => {
      const now = new Date();
      const course = medicineCourse?.(item, now);
      if (!course) return '';
      const day =
        course.weekday !== null ? t(`todayMedicines.course.weekday.${course.weekday}`) : '';
      const kind =
        course.kind === 'weekly' && day
          ? t('todayMedicines.course.weeklyOn', { day })
          : t(`todayMedicines.course.${course.kind}`);
      const left = course.daysLeft;
      let rest = '';
      if (course.continues) {
        rest = t('todayMedicines.course.ongoing');
      } else if (left === 1) {
        rest = t('todayMedicines.course.lastDay');
      } else if (left !== null && left > 1 && left <= 30) {
        rest = t('todayMedicines.course.daysLeft', { count: left });
      } else if (left !== null && left > 30 && course.lastDay) {
        const last = course.lastDay;
        const year = last.getFullYear() !== now.getFullYear() ? ` ${last.getFullYear()}` : '';
        rest = t('todayMedicines.course.until', {
          date: `${last.getDate()} ${t(`monthNames.${last.getMonth()}`)}${year}`,
        });
      }
      return [kind, rest].filter(Boolean).join(' · ');
    };

    if (today.isLoading) {
      return (
        <View
          style={[
            styles.card,
            styles.center,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      );
    }

    if (!today.medicines.length) {
      return (
        <View
          style={[
            styles.card,
            styles.center,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <View
            style={[
              styles.emptyIcon,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <Icon name="pill" size={26} color={theme.colors.onPrimaryContainer} />
          </View>
          <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
            {patientName
              ? t('todayMedicines.emptyFor', { name: patientName })
              : t('todayMedicines.empty')}
          </Text>
          <Text style={[styles.emptyHint, { color: muted }]}>
            {t('todayMedicines.emptyHint')}
          </Text>
        </View>
      );
    }

    const total = today?.totalDoses ?? 0;
    const taken = today?.takenDoses ?? 0;
    const allTaken = total > 0 && taken === total;
    const percent = total > 0 ? Math.round((taken / total) * 100) : 0;
    const lateNight = !allTaken && new Date().getHours() >= 21;
    const progress = allTaken
      ? t('todayMedicines.allTaken')
      : t('todayMedicines.takenOf', { taken, count: total });
    const nextLine =
      !allTaken && nextSlot
        ? t('dashboard.medsNext', {
            slot: t(`todayMedicines.slot.${nextSlot}`),
            time: to12Hour(nextTime),
          })
        : '';
    const doneInk = TONE.done[theme.dark ? 'dark' : 'light'][0];
    const ringColor = allTaken ? doneInk : theme.colors.primary;

    // The full list's header: today's date, then where the day stands — the
    // next dose, all taken, or (nothing left to come) how many were taken.
    const todayDate = new Date();
    const dateLine = `${t(`dayNames.${todayDate.getDay()}`)}, ${todayDate.getDate()} ${t(
      `monthNames.${todayDate.getMonth()}`,
    )}`;
    const statusLine = allTaken ? progress : nextLine || progress;
    const statusColor = allTaken ? doneInk : nextLine ? theme.colors.onPrimaryContainer : muted;

    const progressRing = (
      <View accessible accessibilityLabel={t('todayMedicines.takenOf', { taken, count: total })} style={styles.ring}>
        <Svg width={RING} height={RING}>
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RING_RADIUS}
            stroke={theme.colors.primaryContainer}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          {percent > 0 ? (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RING_RADIUS}
              stroke={ringColor}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={`${(RING_LENGTH * percent) / 100} ${RING_LENGTH}`}
              fill="none"
              rotation={-90}
              originX={RING / 2}
              originY={RING / 2}
            />
          ) : null}
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={[styles.ringText, { color: theme.colors.onSurface }]}>{`${taken}/${total}`}</Text>
        </View>
      </View>
    );

    // The reminder times, in a sheet — on Home and on the full list alike.
    const bell = (
      <Pressable
        onPress={() => setShowSettings(true)}
        accessibilityRole="button"
        accessibilityLabel={t('todayMedicines.reminderTimes')}
        style={({ pressed }) => [
          styles.bell,
          { backgroundColor: theme.colors.primaryContainer, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Icon
          name={reminders?.state?.notifications === 'off' ? 'bell-off-outline' : 'bell-outline'}
          size={21}
          color={theme.colors.onPrimaryContainer}
        />
      </Pressable>
    );

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: allTaken ? DONE : 'transparent',
          },
        ]}
      >
        <View style={styles.header}>
          {progressRing}
          {compact ? (
            // Home: the page's heading names the panel, so the progress leads.
            <View style={styles.headerBody}>
              <Text style={[styles.compactProgress, { color: allTaken ? doneInk : theme.colors.onSurface }]}>
                {progress}
              </Text>
              {nextLine ? (
                <Text style={[styles.statusLine, { color: theme.colors.onPrimaryContainer }]}>{nextLine}</Text>
              ) : null}
            </View>
          ) : (
            <View style={styles.headerBody}>
              <Text style={[styles.dateLine, { color: muted }]}>{dateLine}</Text>
              <View style={styles.titleRow}>
                <Text style={[styles.title, { color: theme.colors.onSurface }]}>
                  {t('todayMedicines.title')}
                </Text>
                {patientName ? (
                  <View style={[styles.badge, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Icon name="account-outline" size={11} color={theme.colors.onPrimaryContainer} />
                    <Text style={[styles.badgeText, { color: theme.colors.onPrimaryContainer }]}>{patientName}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.statusLine, { color: statusColor }]}>{statusLine}</Text>
            </View>
          )}
          {bell}
        </View>

        {/* Reminders cannot come at all: said where the medicines are, with the switch. */}
        {reminders.state?.notifications === 'off' ? (
          <ReminderNote
            tone="warning"
            icon="bell-off-outline"
            message={
              reminders.state?.offAt === 'channel'
                ? t('medicineReminder.channelOff')
                : t('medicineReminder.notificationsOff')
            }
            actionLabel={t('medicineReminder.turnOn')}
            onAction={reminders.openNotificationSettings}
          />
        ) : null}

        {/* Only the slot due next open; on Home each dose in two lines and the long ones cut short. */}
        <TodaySlots
          groups={today?.groups ?? []}
          log={today?.log}
          slotTimes={today?.slotTimes}
          slotState={today?.slotState}
          onToggle={today?.toggleTaken}
          openFirst={nextSlot}
          showPatient={!patientCode && severalPeople}
          slotLook={SLOT_LOOK}
          courseLine={compact ? undefined : courseLine}
          compact={compact}
        />

        {lateNight ? (
          <View style={styles.warning}>
            <Icon name="alert-circle-outline" size={16} color="#B45309" />
            <Text style={styles.warningText}>
              {t('todayMedicines.lateNight', { count: total - taken })}
            </Text>
          </View>
        ) : null}

        <ReminderTimesSheet
          visible={showSettings}
          onClose={() => setShowSettings(false)}
          draftTimes={today?.draftTimes}
          slotTimes={today?.slotTimes}
          setDraftTime={today?.setDraftTime}
          isScheduling={today?.isScheduling}
          saveSchedule={today?.saveSchedule}
          resetSchedule={today?.resetSchedule}
          onTimeOff={reminders?.state?.onTime === 'off' && reminders?.state?.notifications !== 'off'}
          openOnTimeSettings={reminders?.openOnTimeSettings}
          slotLook={SLOT_LOOK}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: 14,
    marginBottom: 14,
    elevation: 2,
    shadowColor: '#0B1030',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  center: {
    alignItems: 'center',
    paddingVertical: 26,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerBody: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
  },
  dateLine: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
  },
  statusLine: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    marginTop: 3,
  },
  ring: {
    width: RING,
    height: RING,
  },
  ringCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13.5,
  },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontFamily: fontFamilies.medium,
    fontSize: 10.5,
  },
  compactProgress: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    padding: 10,
    marginTop: 6,
  },
  warningText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: '#92400E',
  },
});

export default TodayMedicinesPanel;