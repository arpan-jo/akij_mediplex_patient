import React, { memo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { MEDICINE_SLOTS, MedicineSlot, to12Hour } from '@app/core';
import { CustomBottomSheet, CustomButton, CustomDatePicker, fontFamilies, useAppTheme } from '@app/ui';
import ReminderNote from './ReminderNote';

/** 'HH:mm' ↔ the time picker's Date. */
const toDate = (hhmm: string) => {
  const [h, m] = String(hhmm ?? '')
    .split(':')
    .map(Number);
  const date = new Date();
  date.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return date;
};
const toHHmm = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

interface ReminderTimesSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The times being picked, not yet saved. */
  draftTimes: Partial<Record<MedicineSlot, string>> | undefined;
  /** The saved times — what the reminders follow now. */
  slotTimes: Partial<Record<MedicineSlot, string>> | undefined;
  setDraftTime: (slot: MedicineSlot, hhmm: string) => void;
  isScheduling: boolean;
  saveSchedule: () => Promise<boolean>;
  resetSchedule: () => unknown;
  /** Android 12+ without "Alarms & reminders": they come, but late. */
  onTimeOff: boolean;
  openOnTimeSettings: () => void;
  slotLook: Record<MedicineSlot, { icon: string; color: string; tint: string }>;
}

/**
 * The four reminder times, in a sheet off Today's Medicines' bell: what the
 * inline Schedule box did, with the same calls — pick, Save, Reset to defaults.
 * A time picked but not saved says what it was.
 */
export const ReminderTimesSheet = memo<ReminderTimesSheetProps>(function ReminderTimesSheet({
  visible,
  onClose,
  draftTimes,
  slotTimes,
  setDraftTime,
  isScheduling,
  saveSchedule,
  resetSchedule,
  onTimeOff,
  openOnTimeSettings,
  slotLook,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;

  // Android: the system clock dialog straight from the time, as CustomDatePicker
  // opens it. iOS keeps CustomDatePicker, whose spinner sits in its own dialog.
  const pickOnAndroid = (slot: MedicineSlot) =>
    DateTimePickerAndroid.open({
      value: toDate(draftTimes?.[slot] ?? ''),
      mode: 'time',
      // A pick only: Cancel or a tap outside leaves the time as it was.
      onValueChange: (_event, date) => {
        if (date) setDraftTime?.(slot, toHHmm(date));
      },
    });

  return (
    <CustomBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: theme.colors.onSurface }]}>
            {t('todayMedicines.reminderTimes')}
          </Text>
          <Text style={[styles.hint, { color: muted }]}>{t('todayMedicines.reminderHint')}</Text>
        </View>
        <Pressable
          onPress={() => onClose?.()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={styles.close}
        >
          <Icon name="close" size={22} color={muted} />
        </Pressable>
      </View>

      <View style={[styles.rows, { borderColor: theme.colors.outlineVariant }]}>
        {MEDICINE_SLOTS.map((slot, index) => {
          const look = slotLook?.[slot];
          const draft = draftTimes?.[slot] ?? '';
          const saved = slotTimes?.[slot] ?? '';
          const changed = !!draft && !!saved && draft !== saved;
          const name = t(`todayMedicines.slot.${slot}`);
          const tile = theme.dark ? `${look?.color ?? theme.colors.primary}29` : look?.tint ?? theme.colors.primaryContainer;
          return (
            <View
              key={slot}
              style={[
                styles.row,
                index > 0 ? { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant } : null,
              ]}
            >
              <View style={[styles.tile, { backgroundColor: tile }]}>
                <Icon name={look?.icon ?? 'clock-outline'} size={19} color={look?.color ?? theme.colors.onPrimaryContainer} />
              </View>
              <View style={styles.flex}>
                <Text style={[styles.slotName, { color: theme.colors.onSurface }]}>{name}</Text>
                {changed ? (
                  <Text style={[styles.changed, { color: theme.colors.onPrimaryContainer }]}>
                    {t('todayMedicines.changedFrom', { time: to12Hour(saved) })}
                  </Text>
                ) : null}
              </View>
              {Platform.OS === 'android' ? (
                <Pressable
                  onPress={() => pickOnAndroid(slot)}
                  disabled={isScheduling}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${to12Hour(draft)}`}
                  style={({ pressed }) => [
                    styles.time,
                    changed
                      ? { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryContainer }
                      : { borderColor: theme.colors.outline, backgroundColor: theme.colors.surface },
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Icon name="clock-outline" size={16} color={changed ? theme.colors.onPrimaryContainer : muted} />
                  <Text style={[styles.timeText, { color: changed ? theme.colors.onPrimaryContainer : theme.colors.onSurface }]}>
                    {to12Hour(draft)}
                  </Text>
                </Pressable>
              ) : (
                <CustomDatePicker
                  label=""
                  mode="time"
                  value={toDate(draft)}
                  formatString={date => to12Hour(toHHmm(date))}
                  onChange={(date?: Date) => {
                    if (date) setDraftTime?.(slot, toHHmm(date));
                  }}
                  disabled={isScheduling}
                  style={styles.iosPicker}
                />
              )}
            </View>
          );
        })}
      </View>

      {onTimeOff ? (
        <ReminderNote
          icon="clock-alert-outline"
          message={t('medicineReminder.onTimeOff')}
          actionLabel={t('medicineReminder.allow')}
          onAction={openOnTimeSettings}
        />
      ) : null}

      <View style={styles.actions}>
        <CustomButton
          mode="contained"
          icon="check"
          onPress={async () => {
            if (await saveSchedule?.()) onClose?.();
          }}
          loading={isScheduling}
          disabled={isScheduling}
          style={styles.button}
        >
          {t('todayMedicines.saveSchedule')}
        </CustomButton>
        <CustomButton
          mode="text"
          icon="refresh"
          onPress={() => resetSchedule?.()}
          disabled={isScheduling}
          style={styles.button}
        >
          {t('todayMedicines.resetDefaults')}
        </CustomButton>
      </View>
    </CustomBottomSheet>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 4,
  },
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 18,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -10,
    marginRight: -10,
  },
  rows: {
    borderWidth: 1,
    borderRadius: 16,
    marginTop: 14,
  },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
  },
  changed: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    marginTop: 2,
  },
  time: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  timeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
  },
  iosPicker: {
    width: 140,
    marginVertical: 0,
  },
  actions: {
    gap: 4,
    marginTop: 12,
  },
  button: {
    borderRadius: 12,
    marginVertical: 0,
  },
});

export default ReminderTimesSheet;