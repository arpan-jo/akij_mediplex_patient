import React, { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { MedicineSlot, TodayMedicine, takenLogDay, to12Hour } from '@app/core';
import { fontFamilies, useAppTheme } from '@app/ui';
import { doseKey } from './useTodayMedicines';
import { doctorTitle } from './prescriptionUi';

/** Doses an open slot shows on Home before "Show N more". */
const FIRST_DOSES = 4;

/** [ink, tint] in light and dark. */
export const TONE = {
  done: { light: ['#1B7A43', '#E3F6EA'], dark: ['#6FD3A0', '#173126'] },
  missed: { light: ['#8F5B00', '#FFF4DB'], dark: ['#F2C46B', '#3A2E14'] },
} as const;

interface SlotGroup {
  slot: MedicineSlot;
  medicines: TodayMedicine[];
}

interface TodaySlotsProps {
  groups: SlotGroup[];
  log: Record<string, boolean> | undefined;
  slotTimes: Partial<Record<MedicineSlot, string>> | undefined;
  slotState: (slot: MedicineSlot) => 'now' | 'past' | null;
  onToggle: (prescriptionId: number, slot: MedicineSlot) => void;
  /** Open at first: the next slot with a dose still to take, or none. */
  openFirst: MedicineSlot | null;
  /** Whose dose it is, on each row — for a list that covers a family. */
  showPatient: boolean;
  slotLook: Record<MedicineSlot, { icon: string; color: string; tint: string }>;
  /** "Every day · 12 days left" — the panel's own words for a medicine's course; none on Home. */
  courseLine?: (item: TodayMedicine) => string;
  /**
   * Home's short form: a dose in two lines (name; dose and how to take it),
   * and an open slot's first few doses, the rest behind "Show N more".
   */
  compact?: boolean;
}

/**
 * Today's slots, on My Prescriptions and (short) on Home: one box a slot, its
 * medicines named on one line, and only the slot due next open, so what is
 * below stays in reach. An open slot shows every dose with a round tick on the right; a dose
 * from a slot already past and not ticked reads as missed, and can still be
 * ticked. Ticking is the same as before: `onToggle`, kept on the phone.
 */
export const TodaySlots = memo<TodaySlotsProps>(function TodaySlots({
  groups,
  log,
  slotTimes,
  slotState,
  onToggle,
  openFirst,
  showPatient,
  slotLook,
  courseLine,
  compact = false,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const done = TONE.done[theme.dark ? 'dark' : 'light'];
  const missed = TONE.missed[theme.dark ? 'dark' : 'light'];

  // The slot opened at first is chosen once a day, so ticking its last dose
  // does not shut it under the patient's finger.
  const day = takenLogDay();
  const first = useRef<{ day: string; slot: MedicineSlot | null } | null>(null);
  if (first.current?.day !== day) first.current = { day, slot: openFirst ?? null };

  // What the patient opened or shut — today's only.
  const [opened, setOpened] = useState<{ day: string; slots: Partial<Record<MedicineSlot, boolean>> }>({
    day,
    slots: {},
  });
  const openNow = opened?.day === day ? opened?.slots ?? {} : {};
  const isOpen = (slot: MedicineSlot) => openNow?.[slot] ?? slot === first.current?.slot;
  const toggleSlot = (slot: MedicineSlot) =>
    setOpened({ day, slots: { ...openNow, [slot]: !isOpen(slot) } });

  // Home: which open slots show every dose — today's only.
  const [whole, setWhole] = useState<{ day: string; slots: Partial<Record<MedicineSlot, boolean>> }>({
    day,
    slots: {},
  });
  const wholeNow = whole?.day === day ? whole?.slots ?? {} : {};
  const showWhole = (slot: MedicineSlot) => setWhole({ day, slots: { ...wholeNow, [slot]: true } });

  return (
    <View style={styles.list}>
      {(groups ?? []).map(group => {
        const slot = group?.slot;
        if (!slot) return null;
        const medicines = group?.medicines ?? [];
        const look = slotLook?.[slot];
        const open = isOpen(slot);
        const state = slotState?.(slot) ?? null;
        const left = medicines.filter(item => !log?.[doseKey(item?.prescriptionId, slot)])?.length ?? 0;
        const live = state === 'now' && left > 0;
        const name = t(`todayMedicines.slot.${slot}`);
        const time = slotTimes?.[slot] ? to12Hour(slotTimes?.[slot] ?? '') : '';
        const count = t('todayMedicines.medicineCount', { count: medicines?.length ?? 0 });
        // Shut, the names say what is in it; open, the rows below do.
        const sub = open
          ? count
          : medicines
              .map(item => item?.medicine)
              .filter(Boolean)
              .join(', ');
        const status =
          left === 0
            ? { text: t('todayMedicines.slotAllTaken'), ink: done[0], tint: done[1], icon: 'check' }
            : state === 'past'
              ? { text: t('todayMedicines.notTaken', { count: left }), ink: missed[0], tint: missed[1], icon: '' }
              : state === 'now'
                ? { text: t('todayMedicines.now'), ink: theme.colors.onPrimary, tint: theme.colors.primary, icon: '' }
                : null;
        // The slot's own colour, faint behind its icon; on dark, the light tints glare.
        const tile = theme.dark ? `${look?.color ?? theme.colors.primary}29` : look?.tint ?? theme.colors.primaryContainer;

        return (
          <View
            key={slot}
            style={[
              styles.slot,
              live
                ? { borderColor: theme.colors.primary, backgroundColor: theme.colors.elevation?.level1 ?? theme.colors.surface }
                : { borderColor: theme.colors.outlineVariant, backgroundColor: theme.colors.surface },
            ]}
          >
            <Pressable
              onPress={() => toggleSlot(slot)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={[name, time, count, status?.text].filter(Boolean).join(', ')}
              style={({ pressed }) => [styles.slotHead, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.tile, { backgroundColor: tile }]}>
                <Icon name={look?.icon ?? 'pill'} size={19} color={look?.color ?? theme.colors.onPrimaryContainer} />
              </View>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.slotName, { color: theme.colors.onSurface }]}>
                  {name}
                  {time ? <Text style={[styles.slotTime, { color: muted }]}>{`  ·  ${time}`}</Text> : null}
                </Text>
                {sub ? (
                  <Text numberOfLines={1} style={[styles.slotSub, { color: muted }]}>
                    {sub}
                  </Text>
                ) : null}
              </View>
              {status ? (
                <View style={[styles.pill, { backgroundColor: status.tint }]}>
                  {status.icon ? <Icon name={status.icon} size={13} color={status.ink} /> : null}
                  <Text style={[styles.pillText, { color: status.ink }]}>{status.text}</Text>
                </View>
              ) : null}
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={muted} />
            </Pressable>

            {open ? (
              <View style={styles.doses}>
                {(compact && !wholeNow?.[slot] ? medicines.slice(0, FIRST_DOSES) : medicines).map(item => {
                  const key = doseKey(item?.prescriptionId, slot);
                  const taken = !!log?.[key];
                  const isMissed = !taken && state === 'past';
                  const meta = (compact
                    ? [item?.dosage, item?.instructions]
                    : [item?.dosage, item?.formType, item?.instructions]
                  )
                    .filter(Boolean)
                    .join(' · ');
                  const course = courseLine?.(item) ?? '';
                  const doctor = !compact && item?.doctorName ? doctorTitle(item.doctorName) : '';
                  return (
                    <Pressable
                      key={key}
                      onPress={() => onToggle?.(item?.prescriptionId, slot)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: taken }}
                      accessibilityLabel={item?.medicine ?? ''}
                      style={({ pressed }) => [
                        styles.dose,
                        {
                          backgroundColor: taken ? done[1] : isMissed ? missed[1] : theme.colors.background,
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <View style={styles.flex}>
                        <Text
                          numberOfLines={2}
                          style={[
                            styles.doseName,
                            { color: taken ? muted : theme.colors.onSurface },
                            taken ? styles.struck : null,
                          ]}
                        >
                          {item?.medicine}
                        </Text>
                        {meta ? (
                          <Text numberOfLines={2} style={[styles.doseMeta, { color: muted }]}>
                            {meta}
                          </Text>
                        ) : null}
                        {course ? (
                          <Text numberOfLines={2} style={[styles.doseCourse, { color: taken ? muted : theme.colors.onPrimaryContainer }]}>
                            {course}
                          </Text>
                        ) : null}
                        {doctor ? (
                          <Text numberOfLines={1} style={[styles.doseDoctor, { color: muted }]}>
                            {doctor}
                          </Text>
                        ) : null}
                        {isMissed ? (
                          <Text style={[styles.doseMissed, { color: missed[0] }]}>
                            {t('todayMedicines.missedHint', { time })}
                          </Text>
                        ) : null}
                        {showPatient && item?.patientName ? (
                          <View style={[styles.badge, { backgroundColor: theme.colors.primaryContainer }]}>
                            <Icon name="account-outline" size={10} color={theme.colors.onPrimaryContainer} />
                            <Text style={[styles.badgeText, { color: theme.colors.onPrimaryContainer }]}>
                              {item.patientName}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.check,
                          {
                            borderColor: taken ? done[0] : isMissed ? missed[0] : theme.colors.outline,
                            backgroundColor: taken ? done[0] : theme.colors.surface,
                          },
                        ]}
                      >
                        {taken ? <Icon name="check" size={20} color={theme.colors.surface} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
                {compact && !wholeNow?.[slot] && medicines.length > FIRST_DOSES ? (
                  <Pressable
                    onPress={() => showWhole(slot)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.more,
                      { backgroundColor: theme.colors.background, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.moreText, { color: theme.colors.onPrimaryContainer }]}>
                      {t('todayMedicines.showMore', { count: medicines.length - FIRST_DOSES })}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  list: {
    gap: 8,
    marginTop: 14,
  },
  slot: {
    borderRadius: 16,
    borderWidth: 1,
  },
  slotHead: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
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
  slotTime: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
  slotSub: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11.5,
  },
  doses: {
    gap: 8,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  dose: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
  },
  doseName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  doseMeta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 17,
    marginTop: 2,
  },
  doseCourse: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  doseDoctor: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  doseMissed: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
    marginTop: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 5,
  },
  badgeText: {
    fontFamily: fontFamilies.medium,
    fontSize: 10.5,
  },
  more: {
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
  check: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default TodaySlots;