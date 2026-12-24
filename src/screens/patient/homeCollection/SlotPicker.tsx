/**
 * Picking a day and a time for a home collection, as the portal offers it:
 * five days from today, the day's capacity slots (morning, then afternoon and
 * evening), or the three fixed windows where the hospital has set up no slots.
 * Shared by the reschedule sheet and the booking.
 */
import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { HomeCollectionSlot, fromISODate } from '@app/core';
import { fontFamilies } from '@app/ui';
import { LAB_ORDER_SLOTS, slotReason, slotShort } from './labOrderUi';

/** The booking's amber — a fasting test, few places left, a word on the location: [ink, tint], light and dark. */
export const WARN_TONE = { light: ['#7A4B00', '#FFF4E0'], dark: ['#F5C26B', '#3A2E14'] } as const;

interface DayStripProps {
  /** 'YYYY-MM-DD', today first. */
  days: string[];
  value: string;
  months: string[];
  onPick: (day: string) => void;
}

/** The days to choose from, side by side: "Today", then the weekday, over the date. */
export const DayStrip = memo<DayStripProps>(function DayStrip({ days, value, months, onPick }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  return (
    <View style={styles.days} accessibilityRole="radiogroup">
      {(days ?? []).map((day, index) => {
        const date = fromISODate(day);
        const active = day === value;
        const name = index === 0 ? t('homeCollection.today') : t(`days.${date?.getDay?.() ?? 0}`);
        return (
          <Pressable
            key={day}
            onPress={() => onPick?.(day)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            // The month is not on the tile; a screen reader still says it.
            accessibilityLabel={`${name}, ${date?.getDate?.() ?? ''} ${months?.[date?.getMonth?.() ?? -1] ?? ''}`}
            style={({ pressed }) => [
              styles.day,
              {
                backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.dayName, active && styles.strong, { color: active ? theme.colors.onPrimary : muted }]}
            >
              {name}
            </Text>
            <Text style={[styles.dayNumber, { color: active ? theme.colors.onPrimary : theme.colors.onSurface }]}>
              {date?.getDate?.() ?? ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

interface SlotGridProps {
  slots: HomeCollectionSlot[];
  selectedId: number | null;
  onPick: (slot: HomeCollectionSlot) => void;
}

/**
 * The day's slots in two groups, two to a row. Each says how many places are
 * left (or "Available"), or why it cannot be booked; those are not pressable.
 */
export const SlotGrid = memo<SlotGridProps>(function SlotGrid({ slots, selectedId, onPick }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const [warnInk] = theme.dark ? WARN_TONE.dark : WARN_TONE.light;
  const rows = (slots ?? []).filter(slot => (slot?.slotId ?? 0) > 0);
  const groups = [
    {
      key: 'morning',
      label: t('homeCollection.slotGroup.morning'),
      rows: rows.filter(slot => (slot?.startTime ?? '') < '12:00'),
    },
    {
      key: 'later',
      label: t('homeCollection.slotGroup.later'),
      rows: rows.filter(slot => (slot?.startTime ?? '') >= '12:00'),
    },
  ].filter(group => (group?.rows?.length ?? 0) > 0);

  return (
    <View style={styles.groups}>
      {groups.map(group => (
        <View key={group?.key} style={styles.group}>
          <Text accessibilityRole="header" style={[styles.groupLabel, { color: muted }]}>
            {group?.label}
          </Text>
          <View style={styles.grid} accessibilityRole="radiogroup">
            {(group?.rows ?? []).map(slot => {
              const available = !!slot?.available;
              const active = available && slot?.slotId === selectedId;
              const left = slot?.left ?? null;
              // Only a full slot is struck through; a closed one is just greyed.
              const full = !available && String(slot?.reason ?? '').trim() === 'Full';
              const counted = available && !active && left !== null;
              const note = active
                ? t('homeCollection.slotSelected')
                : !available
                  ? slotReason(slot?.reason, t)
                  : left !== null
                    ? t('homeCollection.slotLeft', { count: left })
                    : t('homeCollection.slotAvailable');
              return (
                <Pressable
                  key={slot?.slotId}
                  disabled={!available}
                  onPress={() => onPick?.(slot)}
                  accessibilityRole="radio"
                  accessibilityState={{ disabled: !available, checked: active }}
                  style={({ pressed }) => [
                    styles.slot,
                    {
                      backgroundColor: !available
                        ? theme.colors.background
                        : active
                          ? theme.colors.primaryContainer
                          : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                      opacity: pressed ? 0.85 : 1,
                    },
                    active && styles.slotActive,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.slotTime,
                      active && styles.bold,
                      { color: active ? theme.colors.onPrimaryContainer : available ? theme.colors.onSurface : muted },
                      full && styles.struck,
                    ]}
                  >
                    {slotShort(`${slot?.startTime ?? ''}-${slot?.endTime ?? ''}`, t)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.slotNote,
                      (active || counted) && styles.strong,
                      { color: active ? theme.colors.onPrimaryContainer : counted ? warnInk : muted },
                    ]}
                  >
                    {note}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
});

interface FixedWindowsProps {
  value: string;
  onPick: (value: string) => void;
}

/** The three fixed windows, where the hospital has set up no slots. */
export const FixedWindows = memo<FixedWindowsProps>(function FixedWindows({ value, onPick }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  return (
    <View style={styles.windows} accessibilityRole="radiogroup">
      {LAB_ORDER_SLOTS.map(option => {
        const active = value === option?.value;
        return (
          <Pressable
            key={option?.value}
            onPress={() => onPick?.(option?.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={({ pressed }) => [
              styles.window,
              {
                backgroundColor: active ? theme.colors.primaryContainer : theme.colors.surface,
                borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                opacity: pressed ? 0.85 : 1,
              },
              active && styles.slotActive,
            ]}
          >
            <Icon name={option?.icon} size={20} color={active ? theme.colors.onPrimaryContainer : muted} />
            <Text
              numberOfLines={1}
              style={[
                styles.windowLabel,
                active && styles.bold,
                { color: active ? theme.colors.onPrimaryContainer : theme.colors.onSurface },
              ]}
            >
              {t(option?.labelKey ?? '')}
            </Text>
            <Text numberOfLines={1} style={[styles.windowHint, { color: active ? theme.colors.onPrimaryContainer : muted }]}>
              {t(option?.hintKey ?? '')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  strong: {
    fontFamily: fontFamilies.semibold,
  },
  bold: {
    fontFamily: fontFamilies.bold,
  },
  days: {
    flexDirection: 'row',
    gap: 8,
  },
  day: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  dayName: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  dayNumber: {
    fontFamily: fontFamilies.bold,
    fontSize: 19,
  },
  groups: {
    gap: 14,
  },
  group: {
    gap: 8,
  },
  groupLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  // A fixed half (as the appointment reschedule sheet has it): a lone slot, or the odd last one, keeps its size.
  slot: {
    width: '48.5%',
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  slotActive: {
    borderWidth: 1.5,
  },
  slotTime: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  slotNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  windows: {
    flexDirection: 'row',
    gap: 8,
  },
  window: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 2,
  },
  windowLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  windowHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
});
