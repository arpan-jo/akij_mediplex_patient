import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatLongDate,
  fromISODate,
  getDoctorPhotoUrl,
  stripHonorific,
  to12Hour,
  useStores,
} from '@app/core';
import {
  CustomAvatar,
  CustomBottomSheet,
  CustomButton,
  CustomDialog,
  CustomNoData,
  fontFamilies,
} from '@app/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import { useErrorDialog } from '../../../hooks/useErrorDialog';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { FindDoctorsStackParamList } from '../../../navigation/FindDoctorsStackNavigator';
import { TAB_BAR_CLEARANCE } from '../../../navigation/tabBarLayout';
import DoctorAboutPanel from './DoctorAboutPanel';
import { taka } from './DoctorListItem';
import DoctorSchedulePanel from './DoctorSchedulePanel';
import { DoctorTab, useDoctorDetailsViewModel } from './useDoctorDetailsViewModel';
import DoctorReviewsPanel from './reviews/DoctorReviewsPanel';
import RatingChip from './reviews/RatingChip';

const TABS: { key: DoctorTab; labelKey: string }[] = [
  { key: 'schedule', labelKey: 'doctorProfile.tabSchedule' },
  { key: 'about', labelKey: 'doctorProfile.tabAbout' },
  { key: 'reviews', labelKey: 'doctorProfile.tabReviews' },
];

/**
 * A doctor's page: the profile on top, then the booking under the Schedule
 * tab, with About and Reviews beside it. The button at the foot opens a
 * summary to confirm, and confirming places the booking.
 */
export const DoctorDetails = observer(() => {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation =
    useNavigation<NativeStackNavigationProp<FindDoctorsStackParamList>>();
  const route = useRoute<RouteProp<FindDoctorsStackParamList, 'DoctorDetails'>>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const monthNames = useMonthNames();
  const errorDialog = useErrorDialog();
  const { toastStore } = useStores();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  // Read defensively: a deep link can land here without the id.
  const employeeId = Number(route?.params?.employeeId ?? 0) || 0;
  const viewModel = useDoctorDetailsViewModel(employeeId);
  const { doctor, detail, displayName, officeName, activeTab } = viewModel;

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);

  const handleConfirm = useCallback(async () => {
    const outcome = await viewModel.book();

    if (!outcome?.ok) {
      if (outcome?.message) errorDialog.show(outcome.message);
      return;
    }

    const { result, consultationLabelKey, amount } = outcome.booking;
    viewModel.closeConfirmation();

    // The patient left while the booking was on its way: there is no page to
    // replace, so the token is told the way the portal tells it.
    if (!navigation.isFocused()) {
      toastStore.show(
        t('doctorProfile.booked', { token: result?.serialNo ?? 0 }),
        'success',
      );
      return;
    }

    // Replaces this page: behind the success screen there must be nothing to
    // go back to and confirm a second time.
    navigation.replace('BookingSuccess', {
      doctorName: displayName,
      doctorSpecialty: detail?.doctorSpecialty || doctor?.specialty || '',
      patientName: viewModel.patient?.fullName ?? '',
      date: result?.appointmentDate || viewModel.date,
      time: result?.time || viewModel.bookingTime,
      officeName,
      token: result?.serialNo ?? 0,
      consultationLabel: t(consultationLabelKey),
      amount,
      paymentStatus: result?.paymentStatus ?? '',
    });
  }, [viewModel, errorDialog, toastStore, navigation, displayName, detail, doctor, officeName, t]);

  const muted = theme.colors.onSurfaceVariant;
  const containerStyle = [styles.container, { backgroundColor: theme.colors.background }];

  if (viewModel.isLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={containerStyle}>
        <ScreenHeader title={t('doctorProfile.title')} leading="back" />
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.onPrimaryContainer} />
        </View>
      </SafeAreaView>
    );
  }

  if (!doctor) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={containerStyle}>
        <ScreenHeader title={t('doctorProfile.title')} leading="back" />
        <View style={styles.centered}>
          <CustomNoData
            iconName="account-off-outline"
            message={
              viewModel.isNotFound
                ? t('doctorProfile.notFoundTitle')
                : viewModel.loadError || t('common.somethingWentWrong')
            }
          />
          {viewModel.isNotFound ? (
            <Text style={[styles.caption, styles.centeredText, { color: muted }]}>
              {t('doctorProfile.notFoundBody')}
            </Text>
          ) : null}
          <CustomButton
            mode="contained"
            onPress={viewModel.isNotFound ? goBack : viewModel.reload}
            style={styles.stateButton}
          >
            {t(viewModel.isNotFound ? 'doctorProfile.backToDoctors' : 'common.retry')}
          </CustomButton>
        </View>
      </SafeAreaView>
    );
  }

  const photoUri = getDoctorPhotoUrl(doctor?.photoUrl, doctor?.employeeId, doctor?.accountId);
  // The booking bar belongs to Schedule; on About or Reviews it shows only once a
  // date and a window are chosen there, so the choice can still be booked — a
  // disabled bar would only take room from a review being written.
  const showFooter = activeTab === 'schedule' || !!viewModel.canBook;
  const experienceYears = doctor?.experienceYears ?? 0;
  const currentFee = viewModel.currentFee ?? 0;
  // A chosen visit at ৳0 is a free consultation; with nothing chosen there is no price yet.
  const feeLabel =
    currentFee > 0 ? taka(currentFee) : viewModel.selectedOption ? t('doctorProfile.free') : '—';

  const experienceText = experienceYears
    ? t('doctorProfile.yearsShort', { count: experienceYears })
    : detail?.experience || '';
  const specialty = detail?.doctorSpecialty || doctor?.specialty || '';

  // The bar's line: what is chosen, so the booking can be read before it is confirmed.
  const chosenDay = viewModel.date ? fromISODate(viewModel.date) : null;
  const chosenLine = viewModel.canBook
    ? [
        chosenDay
          ? `${t(`days.${chosenDay.getDay()}`)}, ${chosenDay.getDate()} ${monthNames[chosenDay.getMonth()] ?? ''}`
          : '',
        viewModel.selectedSlot ? to12Hour(viewModel.bookingTime) : '',
        viewModel.selectedOption ? t(viewModel.selectedOption.labelKey) : '',
      ]
        .filter(Boolean)
        .join('  ·  ')
    : '';

  const summary = [
    { label: t('doctorProfile.patient'), value: viewModel.patient?.fullName || '—' },
    {
      label: t('doctorProfile.consultationOption'),
      value: viewModel.selectedOption ? t(viewModel.selectedOption.labelKey) : '—',
    },
    { label: t('doctorProfile.date'), value: formatLongDate(viewModel.date, monthNames) || '—' },
    {
      label: t('doctorProfile.time'),
      value: viewModel.selectedSlot ? to12Hour(viewModel.bookingTime) : '—',
    },
    { label: t('doctorProfile.office'), value: officeName },
    { label: t('doctorProfile.chiefComplaint'), value: viewModel.reason?.trim() ?? '' },
    { label: t('doctorProfile.campaign'), value: viewModel.pickedCampaign?.campaignName ?? '' },
  ].filter(row => row.value);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={containerStyle}>
      <ScreenHeader title={t('doctorProfile.title')} leading="back" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: keyboardHeight
              ? keyboardHeight + 24
              : showFooter
              ? 24
              : insets.bottom + TAB_BAR_CLEARANCE,
          },
        ]}
      >
        {/* ── The doctor ── */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          <View style={styles.profileRow}>
            <CustomAvatar
              type={photoUri ? 'image' : 'text'}
              value={photoUri || stripHonorific(displayName) || '?'}
              fallback={stripHonorific(displayName)}
              size={56}
            />
            <View style={styles.flex}>
              <Text style={[styles.name, { color: theme.colors.onSurface }]}>
                {displayName || t('common.na')}
              </Text>
              {specialty || officeName ? (
                <Text numberOfLines={2} style={[styles.specialty, { color: theme.colors.onTertiaryContainer }]}>
                  {[specialty, officeName].filter(Boolean).join('  ·  ')}
                </Text>
              ) : null}
              {doctor?.reviewCount ? (
                <Pressable
                  onPress={() => viewModel.setActiveTab('reviews')}
                  accessibilityRole="button"
                  hitSlop={6}
                  style={styles.rating}
                >
                  <RatingChip average={doctor?.averageRating} count={doctor?.reviewCount} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Plain facts, not tiles: nothing here is tapped. Department and the
              rest of the profile are under About. */}
          {experienceText || feeLabel !== '—' ? (
            <View style={[styles.facts, { borderTopColor: theme.colors.outlineVariant }]}>
              <Text style={[styles.factsText, { color: muted }]}>
                {experienceText ? t('doctorProfile.experienceLine', { experience: experienceText }) : ''}
                {experienceText && feeLabel !== '—' ? '  ·  ' : ''}
                {feeLabel !== '—' ? (
                  <Text style={[styles.factsStrong, { color: theme.colors.onSurface }]}>
                    {currentFee > 0 ? t('doctorProfile.feeLine', { fee: feeLabel }) : feeLabel}
                  </Text>
                ) : null}
              </Text>
            </View>
          ) : null}
        </View>

        {/* ── Tabs: the choices made under Schedule survive a look at the others ── */}
        <View style={[styles.tabs, { backgroundColor: theme.colors.surfaceVariant }]}>
          {TABS.map(tab => {
            const active = tab.key === activeTab;
            return (
              <Pressable
                key={tab.key}
                onPress={() => viewModel.setActiveTab(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && [styles.tabActive, { backgroundColor: theme.colors.surface }]]}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active ? theme.colors.onPrimaryContainer : muted,
                      fontFamily: active ? fontFamilies.semibold : fontFamilies.regular,
                    },
                  ]}
                >
                  {t(tab.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeTab === 'schedule' ? <DoctorSchedulePanel viewModel={viewModel} /> : null}

        {activeTab === 'about' ? (
          <DoctorAboutPanel
            detail={detail}
            officeName={officeName}
            experienceYears={experienceYears}
          />
        ) : null}

        {activeTab === 'reviews' ? (
          <DoctorReviewsPanel employeeId={employeeId} onReviewed={viewModel.refreshDoctor} />
        ) : null}
      </ScrollView>

      {/* ── The way on: open while a date and a window are chosen ── */}
      {showFooter ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.outlineVariant,
              paddingBottom: insets.bottom + TAB_BAR_CLEARANCE - 14,
            },
          ]}
        >
          {viewModel.canBook ? (
            <View style={styles.chosenRow}>
              <Text numberOfLines={1} style={[styles.chosenText, { color: theme.colors.onSurface }]}>
                {chosenLine}
              </Text>
              <Pressable onPress={viewModel.clearSelection} hitSlop={10} accessibilityRole="button">
                <Text style={[styles.clear, { color: theme.colors.onPrimaryContainer }]}>
                  {t('doctorProfile.clear')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text style={[styles.caption, styles.footerHint, { color: muted }]}>
              {t('doctorProfile.selectFirst')}
            </Text>
          )}
          <CustomButton
            mode="contained"
            onPress={viewModel.openConfirmation}
            disabled={!viewModel.canBook}
            style={styles.footerButton}
          >
            {currentFee > 0
              ? `${t('doctorProfile.bookAppointment')}  ·  ${taka(currentFee)}`
              : t('doctorProfile.bookAppointment')}
          </CustomButton>
        </View>
      ) : null}

      {/* ── Confirmation: nothing is sent until this is confirmed ── */}
      <CustomBottomSheet visible={viewModel.isConfirming} onClose={viewModel.closeConfirmation}>
        <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>
          {t('doctorProfile.confirmationTitle')}
        </Text>
        <View style={[styles.summary, { borderColor: theme.colors.outlineVariant }]}>
          {summary.map((row, index) => (
            <View
              key={row.label}
              style={[
                styles.summaryRow,
                index > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant },
              ]}
            >
              <Text style={[styles.caption, { color: muted }]}>{row.label}</Text>
              <Text style={[styles.summaryValue, { color: theme.colors.onSurface }]}>{row.value}</Text>
            </View>
          ))}
          <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: theme.colors.outlineVariant }]}>
            <Text style={[styles.priceLabel, { color: theme.colors.onSurface }]}>
              {t('doctorProfile.price')}
            </Text>
            <Text style={[styles.priceValue, { color: theme.colors.onPrimaryContainer }]}>
              {feeLabel}
            </Text>
          </View>
        </View>
        <CustomButton
          mode="contained"
          onPress={handleConfirm}
          loading={viewModel.isBooking}
          style={styles.footerButton}
        >
          {t(viewModel.isBooking ? 'doctorProfile.booking' : 'doctorProfile.confirmBooking')}
        </CustomButton>
      </CustomBottomSheet>

      <CustomDialog
        visible={errorDialog.visible}
        title={t('doctorProfile.errorTitle')}
        tone="error"
        message={errorDialog.message}
        confirmText={t('common.ok')}
        onConfirm={errorDialog.dismiss}
        onDismiss={errorDialog.dismiss}
        showCancel={false}
      />
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centeredText: {
    textAlign: 'center',
  },
  stateButton: {
    marginTop: 16,
    borderRadius: 12,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 16.5,
  },
  specialty: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    marginTop: 2,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  facts: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  factsText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  factsStrong: {
    fontFamily: fontFamilies.semibold,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginTop: 14,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 11,
    paddingVertical: 10,
  },
  tabActive: {
    boxShadow: '0px 1px 3px rgba(16, 24, 40, 0.12)',
  },
  tabText: {
    fontSize: 13,
  },
  rating: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  footerHint: {
    textAlign: 'center',
    marginBottom: 6,
  },
  chosenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  chosenText: {
    flex: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  clear: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  footerButton: {
    marginVertical: 0,
    borderRadius: 14,
  },
  sheetTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
    marginBottom: 12,
  },
  summary: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
  },
  summaryValue: {
    flexShrink: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    textAlign: 'right',
  },
  priceLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  priceValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
});

export default DoctorDetails;
