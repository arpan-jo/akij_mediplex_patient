import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { formatLongDate, fromISODate, to12Hour, toISODate } from '@app/core';
import {
  CustomButton,
  CustomDatePicker,
  CustomDropdown,
  CustomInput,
  fontFamilies,
} from '@app/ui';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { AVAILABLE_COLOR, taka } from './DoctorListItem';
import { DoctorDetailsViewModel } from './useDoctorDetailsViewModel';
import { DAY_ABBRS } from './weekdays';

interface DoctorSchedulePanelProps {
  viewModel: DoctorDetailsViewModel;
}

/**
 * The seven days a weekday pill can stand for, from today on — each pill picks
 * the next date of its weekday, so in date order they are exactly these.
 */
const weekFromToday = () =>
  Array.from({ length: 7 }, (_, offset) => {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    return {
      abbr: DAY_ABBRS[day.getDay()] ?? '',
      dayIndex: day.getDay(),
      date: day.getDate(),
      month: day.getMonth(),
      year: day.getFullYear(),
    };
  });

/**
 * The Schedule tab of a doctor's page — the whole booking form: who the visit
 * is for, the date, that date's windows, a time inside the chosen one, the
 * visit type and the complaint.
 */
export const DoctorSchedulePanel = memo<DoctorSchedulePanelProps>(
  function DoctorSchedulePanel({ viewModel }) {
    const theme = useTheme();
    const { t } = useTranslation();
    const monthNames = useMonthNames();

    const {
      campaigns,
      patient,
      date,
      dayName,
      isCustomDate,
      scheduledDays,
      slots,
      isSlotsLoading,
      selectedSlot,
      selectedSlotId,
      subSlotTime,
      isSubSlotsOpen,
      autoTime,
      consultationOptions,
      consultationType,
      detail,
      officeName,
    } = viewModel;

    const muted = theme.colors.onSurfaceVariant;
    const subSlots = selectedSlot?.subSlots ?? [];

    // Three times to a row, edge to edge with the window above; "Auto" takes two.
    const [timeGridWidth, setTimeGridWidth] = useState(0);
    const timeCell = timeGridWidth > 0 ? (timeGridWidth - TIME_GAP * 2) / 3 : 0;
    const timeCellStyle = timeCell > 0 ? { width: timeCell } : styles.timeFallback;
    const autoCellStyle = timeCell > 0 ? { width: timeCell * 2 + TIME_GAP } : styles.timeAutoFallback;
    const autoLabel = autoTime
      ? t('doctorProfile.autoTime', { time: to12Hour(autoTime) })
      : t('doctorProfile.auto');

    const week = weekFromToday();
    const first = week[0];
    const last = week[week.length - 1];
    // "Dec 2026", or "Dec – Jan 2027" when the week runs into the next month.
    const monthLabel =
      first.month === last.month
        ? `${monthNames[first.month]} ${first.year}`
        : first.year === last.year
        ? `${monthNames[first.month]} – ${monthNames[last.month]} ${last.year}`
        : `${monthNames[first.month]} ${first.year} – ${monthNames[last.month]} ${last.year}`;

    /** The small line under a visit type: what it covers or how long it holds. */
    const hintOf = (type: string): string => {
      if (type === 'follow_up') {
        return detail?.followUpValidDuration
          ? t('doctorProfile.validDays', { count: detail.followUpValidDuration })
          : '';
      }
      if (type === 'report') return t('doctorProfile.reportDiscussion');
      return officeName;
    };

    return (
      <View>
        {/* Without the doctor's terms there are no days and no visit types to
            choose, so the way to read them again comes first. */}
        {detail ? null : (
          <View style={[styles.notice, { backgroundColor: theme.colors.errorContainer }]}>
            <Text style={[styles.noticeText, { color: theme.colors.onErrorContainer }]}>
              {viewModel.detailError || t('common.somethingWentWrong')}
            </Text>
            <CustomButton
              mode="text"
              onPress={viewModel.reloadDetail}
              textColor={theme.colors.onErrorContainer}
              style={styles.noticeButton}
            >
              {t('common.retry')}
            </CustomButton>
          </View>
        )}

        {/* ── Who the visit is for: always the signed-in patient, so a plain row ── */}
        <Text style={[styles.overline, { color: muted }]}>
          {t('doctorProfile.appointmentFor')}
        </Text>
        <View style={styles.patientRow}>
          <View style={[styles.patientIcon, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon name="account-outline" size={17} color={theme.colors.onPrimaryContainer} />
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.patientName, { color: theme.colors.onSurface }]}>
              {patient?.fullName || t('common.na')}
            </Text>
            {patient?.phone || patient?.patientCode ? (
              <Text numberOfLines={1} style={[styles.caption, { color: muted }]}>
                {[patient?.phone, patient?.patientCode].filter(Boolean).join('  ·  ')}
              </Text>
            ) : null}
          </View>
        </View>

        {/* ── Date ── */}
        <View style={styles.labelRow}>
          <Text style={[styles.heading, styles.labelInRow, { color: theme.colors.onSurface }]}>
            {isCustomDate ? t('doctorProfile.appointmentDate') : monthLabel}
          </Text>
          <Pressable
            onPress={viewModel.toggleCustomDate}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.linkRow}
          >
            {isCustomDate ? null : (
              <Icon name="calendar-month-outline" size={16} color={theme.colors.onPrimaryContainer} />
            )}
            <Text style={[styles.link, { color: theme.colors.onPrimaryContainer }]}>
              {t(isCustomDate ? 'doctorProfile.pickWeekday' : 'doctorProfile.otherDate')}
            </Text>
          </Pressable>
        </View>

        {isCustomDate ? (
          <CustomDatePicker
            label={t('doctorProfile.appointmentDate')}
            value={date ? fromISODate(date) : undefined}
            onChange={picked => viewModel.pickDate(toISODate(picked))}
            minimumDate={new Date()}
            formatString={picked => formatLongDate(toISODate(picked), monthNames)}
          />
        ) : (
          <View style={styles.dayRow}>
            {week.map(day => {
              const enabled = scheduledDays?.has(day.abbr) ?? false;
              const active = enabled && viewModel.isWeekdayActive(day.abbr);
              const ink = active ? theme.colors.onPrimary : enabled ? theme.colors.onSurface : muted;

              return (
                <Pressable
                  key={day.abbr}
                  disabled={!enabled}
                  onPress={() => viewModel.pickWeekday(day.abbr)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t(`dayNames.${day.dayIndex}`)} ${day.date} ${monthNames[day.month]}`}
                  accessibilityState={{ disabled: !enabled, selected: active }}
                  accessibilityHint={enabled ? undefined : t('doctorProfile.noScheduleDay')}
                  style={[
                    styles.dayPill,
                    enabled
                      ? {
                          backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                          borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                        }
                      : styles.dayOff,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.dayName, { color: active ? theme.colors.onPrimary : muted }]}
                  >
                    {t(`days.${day.dayIndex}`)}
                  </Text>
                  <Text style={[styles.dayDate, !enabled && styles.faint, { color: ink }]}>
                    {day.date}
                  </Text>
                  {enabled ? null : (
                    <Text numberOfLines={1} style={[styles.dayOffText, { color: muted }]}>
                      {t('doctorProfile.dayOff')}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ── That date's windows ── */}
        {date ? (
          <View>
            <Text style={[styles.heading, styles.headingSpaced, { color: theme.colors.onSurface }]}>
              {t('doctorProfile.time')}
            </Text>

            {isSlotsLoading ? (
              <View style={styles.loader}>
                <ActivityIndicator size="small" color={theme.colors.onPrimaryContainer} />
              </View>
            ) : (slots?.length ?? 0) === 0 ? (
              <View style={[styles.emptyBox, { borderColor: theme.colors.outlineVariant }]}>
                <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
                  {t('doctorProfile.noAvailability', { day: dayName })}
                </Text>
                <Text style={[styles.caption, { color: muted }]}>
                  {t('doctorProfile.pickAnotherDate')}
                </Text>
              </View>
            ) : (
              <View style={styles.slotGrid}>
                {slots?.map(slot => {
                  const hasCapacity = (slot?.bookingCapacity ?? 0) > 0;
                  const full = hasCapacity && (slot?.availableSlots ?? 0) <= 0;
                  const active = slot?.slotId === selectedSlotId;

                  return (
                    <Pressable
                      key={slot?.slotId}
                      disabled={full}
                      onPress={() => viewModel.pickSlot(slot)}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: full, selected: active }}
                      style={[
                        styles.slot,
                        full
                          ? [styles.slotFull, { borderColor: theme.colors.outline }]
                          : {
                              backgroundColor: active
                                ? theme.colors.primaryContainer
                                : theme.colors.surface,
                              borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                            },
                        active && styles.slotActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.slotTime,
                          { color: full ? muted : theme.colors.onSurface },
                        ]}
                      >
                        {`${to12Hour(slot?.startTime ?? '')} – ${to12Hour(slot?.endTime ?? '')}`}
                      </Text>
                      {full || hasCapacity ? (
                        <Text
                          style={[
                            styles.slotCount,
                            { color: full ? muted : AVAILABLE_COLOR },
                          ]}
                        >
                          {full
                            ? t('doctorProfile.full')
                            : t('doctorProfile.slotLeft', {
                                available: slot?.availableSlots ?? 0,
                                capacity: slot?.bookingCapacity ?? 0,
                              })}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* ── A time inside the chosen window; "Auto" leaves it to the server ── */}
        {selectedSlot && subSlots.length > 1 ? (
          <View style={styles.subSlots}>
            <Pressable
              onPress={viewModel.toggleSubSlots}
              accessibilityRole="button"
              accessibilityState={{ expanded: isSubSlotsOpen }}
              style={[styles.subSlotHeader, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}
            >
              <Icon name="clock-outline" size={18} color={theme.colors.onPrimaryContainer} />
              <Text style={[styles.subSlotTitle, { color: theme.colors.onSurface }]}>
                {t('doctorProfile.pickTime', { minutes: selectedSlot?.perPatientMinutes ?? 0 })}
              </Text>
              <Text style={[styles.subSlotState, { color: subSlotTime ? AVAILABLE_COLOR : muted }]}>
                {subSlotTime ? `✓ ${to12Hour(subSlotTime)}` : autoLabel}
              </Text>
              <Icon name={isSubSlotsOpen ? 'chevron-up' : 'chevron-down'} size={18} color={muted} />
            </Pressable>

            {isSubSlotsOpen ? (
              <View
                style={styles.timeGrid}
                onLayout={event => setTimeGridWidth(event?.nativeEvent?.layout?.width ?? 0)}
              >
                <Pressable
                  onPress={() => viewModel.setSubSlotTime('')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !subSlotTime }}
                  style={[
                    styles.time,
                    autoCellStyle,
                    {
                      backgroundColor: !subSlotTime ? theme.colors.primary : theme.colors.surface,
                      borderColor: !subSlotTime ? theme.colors.primary : theme.colors.outlineVariant,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.timeText,
                      { color: !subSlotTime ? theme.colors.onPrimary : theme.colors.onPrimaryContainer },
                    ]}
                  >
                    {autoLabel}
                  </Text>
                </Pressable>

                {subSlots.map(sub => {
                  const taken = Boolean(sub?.isBooked || sub?.isPast);
                  const active = !!subSlotTime && subSlotTime === sub?.startTime;

                  return (
                    <Pressable
                      key={sub?.startTime}
                      disabled={taken}
                      onPress={() => viewModel.setSubSlotTime(sub?.startTime ?? '')}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: taken, selected: active }}
                      accessibilityHint={
                        taken
                          ? t(sub?.isBooked ? 'doctorProfile.alreadyBooked' : 'doctorProfile.timePassed')
                          : undefined
                      }
                      style={[
                        styles.time,
                        timeCellStyle,
                        {
                          backgroundColor: active
                            ? theme.colors.primary
                            : taken
                            ? theme.colors.surfaceVariant
                            : theme.colors.surface,
                          borderColor: active
                            ? theme.colors.primary
                            : taken
                            ? theme.colors.surfaceVariant
                            : theme.colors.outlineVariant,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.timeText,
                          taken && styles.struck,
                          {
                            color: active
                              ? theme.colors.onPrimary
                              : taken
                              ? muted
                              : theme.colors.onSurface,
                          },
                        ]}
                      >
                        {to12Hour(sub?.startTime ?? '')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* ── Visit type: New Patient always (Free at ৳0), the others when priced ── */}
        {consultationOptions.length > 0 ? (
          <View>
            <Text style={[styles.heading, styles.headingSpaced, { color: theme.colors.onSurface }]}>
              {t('doctorProfile.consultationOptions')}
            </Text>
            {consultationOptions.map(option => {
              const active = option.type === consultationType;
              const hint = hintOf(option.type);

              return (
                <Pressable
                  key={option.type}
                  onPress={() => viewModel.setConsultationType(option.type)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.option,
                    {
                      backgroundColor: active ? theme.colors.primaryContainer : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                    },
                    active && styles.optionActive,
                  ]}
                >
                  <Icon
                    name={active ? 'radiobox-marked' : 'radiobox-blank'}
                    size={22}
                    color={active ? theme.colors.onPrimaryContainer : muted}
                  />
                  <View style={styles.flex}>
                    <Text style={[styles.optionTitle, { color: theme.colors.onSurface }]}>
                      {t(option.labelKey)}
                    </Text>
                    {hint ? (
                      <Text numberOfLines={1} style={[styles.caption, { color: muted }]}>
                        {hint}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.optionFee,
                      {
                        color:
                          option.fee > 0
                            ? active
                              ? theme.colors.onPrimaryContainer
                              : theme.colors.onSurface
                            : AVAILABLE_COLOR,
                      },
                    ]}
                  >
                    {option.fee > 0 ? taka(option.fee) : t('doctorProfile.free')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* ── Complaint: optional ── */}
        <Text style={[styles.heading, styles.headingSpaced, { color: theme.colors.onSurface }]}>
          {t('doctorProfile.chiefComplaint')}
        </Text>
        <CustomInput
          label={t('doctorProfile.chiefComplaint')}
          value={viewModel.reason}
          onChangeText={viewModel.setReason}
          placeholder={t('doctorProfile.chiefComplaintPlaceholder')}
          compact
        />

        {/* ── How they heard of the hospital: optional, only while the branch runs a campaign ── */}
        {campaigns?.length ? (
          <View>
            <Text style={[styles.heading, styles.headingSpaced, { color: theme.colors.onSurface }]}>
              {t('doctorProfile.hearAboutUs')}{' '}
              <Text style={[styles.caption, { color: muted }]}>({t('doctorProfile.optional')})</Text>
            </Text>
            <CustomDropdown
              label={t('doctorProfile.chooseOne')}
              placeholder={t('doctorProfile.chooseOne')}
              items={[
                { label: t('doctorProfile.noCampaign'), value: '0' },
                ...campaigns.map(campaign => ({
                  label: campaign?.campaignName ?? '',
                  value: String(campaign?.campaignId ?? 0),
                })),
              ]}
              value={viewModel.pickedCampaign ? String(viewModel.pickedCampaign.campaignId) : ''}
              onValueChange={value => viewModel.setCampaignId(Number(value) || 0)}
            />
          </View>
        ) : null}
      </View>
    );
  },
);

const TIME_GAP = 10;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingLeft: 12,
    marginBottom: 14,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  noticeButton: {
    marginVertical: 0,
  },
  // A quiet section name over a plain row — not a heading for a choice.
  overline: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  heading: {
    fontFamily: fontFamilies.bold,
    fontSize: 15.5,
  },
  headingSpaced: {
    marginTop: 22,
    marginBottom: 10,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  labelInRow: {
    flexShrink: 1,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  link: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  patientIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  dayRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 62,
    paddingVertical: 6,
  },
  // A day the doctor does not sit: no pill, only its date, faded.
  dayOff: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  dayName: {
    fontFamily: fontFamilies.medium,
    fontSize: 11,
  },
  dayDate: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    marginTop: 1,
  },
  faint: {
    opacity: 0.6,
    fontFamily: fontFamilies.semibold,
  },
  dayOffText: {
    fontFamily: fontFamilies.regular,
    fontSize: 9.5,
  },
  loader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingVertical: 18,
    gap: 2,
  },
  emptyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  slot: {
    flexBasis: '48%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 2,
  },
  slotActive: {
    borderWidth: 1.5,
  },
  // A full window stays in its place so the day reads whole, but drawn as an empty outline.
  slotFull: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
  },
  slotTime: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  slotCount: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
  },
  subSlots: {
    marginTop: 12,
  },
  subSlotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  subSlotTitle: {
    flex: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  subSlotState: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TIME_GAP,
    marginTop: 10,
  },
  time: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 4,
  },
  // Until the grid is measured (one frame), close to the measured sizes.
  timeFallback: {
    flexBasis: '31%',
  },
  timeAutoFallback: {
    flexBasis: '64%',
  },
  timeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  optionActive: {
    borderWidth: 1.5,
  },
  optionTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  optionFee: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
});

export default DoctorSchedulePanel;
