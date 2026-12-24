import React, { memo, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CustomButton, fontFamilies } from '@app/ui';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { rescheduleDays } from './labOrderUi';
import { DayStrip, FixedWindows, SlotGrid, WARN_TONE } from './SlotPicker';
import type { NewLabOrderViewModel } from './useNewLabOrder';

/**
 * Step 3 — the day and the time, as the portal's slot screen offers them: five
 * days from today, a word on fasting when a picked test needs it, then the
 * day's slots (or why it is shut), or the fixed windows where the hospital set
 * up none. Who the visit is for is chosen once, on the tests step.
 */
export const BookingTimeStep = memo<{ viewModel: NewLabOrderViewModel }>(function BookingTimeStep({ viewModel }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const months = useMonthNames();
  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onPrimaryContainer;
  const days = useMemo(() => rescheduleDays(), []);
  const [warnInk, warnTint] = theme.dark ? WARN_TONE.dark : WARN_TONE.light;
  const fasting = viewModel?.fastingTests ?? [];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.form} showsVerticalScrollIndicator={false}>
      <DayStrip days={days} value={viewModel?.date ?? ''} months={months} onPick={viewModel.pickDate} />

      {fasting.length ? (
        <View style={[styles.fasting, { backgroundColor: warnTint }]}>
          <Text style={[styles.fastingText, { color: warnInk }]}>
            {`${fasting
              .map(item => t('homeCollection.needsFasting', { name: item?.itemName ?? '', time: item?.fasting ?? '' }))
              .join(' ')} ${t('homeCollection.morningRecommended')}`}
          </Text>
        </View>
      ) : null}

      {viewModel?.isSlotsLoading ? (
        <View style={styles.state}>
          <ActivityIndicator size="small" color={ink} />
        </View>
      ) : viewModel?.slotsError !== null ? (
        <View style={[styles.box, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <Text style={[styles.boxText, { color: muted }]}>{viewModel?.slotsError || t('homeCollection.slotsFailed')}</Text>
          <CustomButton mode="text" onPress={viewModel.retrySlots} style={styles.retry}>
            {t('common.retry')}
          </CustomButton>
        </View>
      ) : viewModel?.closed ? (
        // The server's own words: a holiday, or the area full for the day.
        <View style={[styles.box, { backgroundColor: theme.colors.errorContainer, borderColor: theme.colors.errorContainer }]}>
          <Icon name="calendar-remove-outline" size={18} color={theme.colors.onErrorContainer} />
          <Text style={[styles.boxText, { color: theme.colors.onErrorContainer }]}>
            {`${viewModel?.closed} ${t('homeCollection.chooseAnotherDay')}`}
          </Text>
        </View>
      ) : viewModel?.hasSlots ? (
        <SlotGrid slots={viewModel?.slots ?? []} selectedId={viewModel?.slot?.slotId ?? null} onPick={viewModel.pickSlot} />
      ) : (
        <FixedWindows value={viewModel?.fixedWindow ?? ''} onPick={viewModel.setFixedWindow} />
      )}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  form: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 14,
  },
  fasting: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fastingText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 19,
  },
  state: {
    minHeight: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boxText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  // CustomButton's own 8 dp margins would stretch the box.
  retry: {
    marginVertical: 0,
  },
});

export default BookingTimeStep;
