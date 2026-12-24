import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { formatTaka } from '@app/core';
import { CustomButton, fontFamilies } from '@app/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useKeyboardOverlap } from '../../../hooks/useKeyboardOverlap';
import { useMonthNames } from '../../../hooks/useMonthNames';
import type { MainNavigationProp } from '../../../navigation/MainNavigator';
import { HomeCollectionStackParamList } from '../../../navigation/HomeCollectionStackNavigator';
import BookingAddressStep from './BookingAddressStep';
import BookingReviewStep from './BookingReviewStep';
import BookingTestsStep from './BookingTestsStep';
import BookingTimeStep from './BookingTimeStep';
import { visitDay } from './labOrderUi';
import { BookingStep, useNewLabOrder } from './useNewLabOrder';

/** Each step: its short name on the strip, and what it asks, under the title. */
const STEPS = [
  { labelKey: 'homeCollection.stepTests', titleKey: 'homeCollection.stepTestsTitle' },
  { labelKey: 'homeCollection.stepAddress', titleKey: 'homeCollection.stepAddressTitle' },
  { labelKey: 'homeCollection.stepTime', titleKey: 'homeCollection.dayAndTime' },
  { labelKey: 'homeCollection.stepConfirm', titleKey: 'homeCollection.stepConfirmTitle' },
] as const;

/** What the bar at the bottom says on a step, and its button. */
interface FooterState {
  label: string;
  /** The label in the main ink, not muted. */
  strong?: boolean;
  detail?: string;
  amount: string;
  /** The amount to pay, in its largest size. */
  big?: boolean;
  hint?: string;
  action: string;
  onPress: () => void;
  enabled: boolean;
  loading?: boolean;
}

/**
 * Booking a home collection, as the portal's four screens: the tests, the
 * address, the day and time, and the review — on a phone, one full screen with
 * the four steps under the header and where the booking stands, with the way
 * on, pinned to the bottom, above the keyboard. Back goes a step back. Once
 * placed, the new order opens, with its door OTP.
 */
export const NewLabOrderScreen = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const months = useMonthNames();
  const navigation = useNavigation<NativeStackNavigationProp<HomeCollectionStackParamList>>();
  const viewModel = useNewLabOrder();
  const rootRef = useRef<View>(null);
  const { overlap, isKeyboardOpen, remeasure } = useKeyboardOverlap(rootRef);
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onPrimaryContainer;
  const { step, setStep } = viewModel;

  // The iOS edge swipe would leave the whole booking; past the first step it is off,
  // so going back is one step at a time, as with the header and Android back.
  useLayoutEffect(() => {
    navigation?.setOptions?.({ gestureEnabled: step === 1 });
  }, [navigation, step]);

  const goBack = useCallback(() => {
    if (step > 1) {
      setStep((step - 1) as BookingStep);
      return;
    }
    if (navigation?.canGoBack?.()) navigation.goBack();
  }, [step, setStep, navigation]);

  // The portal's "+ Family member": to My Profile, where family members are added — opened as a
  // section of its own, so its Back comes back to this booking and the tabs are left as they were.
  // Back here, the profiles are read again so the new one can be chosen.
  const addingFamilyRef = useRef(false);
  const openProfile = useCallback(() => {
    addingFamilyRef.current = true;
    navigation?.getParent?.<MainNavigationProp>()?.navigate?.('MyProfile', { screen: 'ProfileMain', pop: true });
  }, [navigation]);
  const { refreshProfiles } = viewModel;
  useFocusEffect(
    useCallback(() => {
      if (!addingFamilyRef.current) return;
      addingFamilyRef.current = false;
      refreshProfiles?.();
    }, [refreshProfiles]),
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (step > 1) {
          setStep((step - 1) as BookingStep);
          return true;
        }
        return false;
      });
      return () => subscription?.remove?.();
    }, [step, setStep]),
  );

  const place = useCallback(async () => {
    const order = await viewModel.place();
    if (!order) return;
    // The new order, with the OTP the patient will tell the collector.
    if (order?.orderId) navigation.replace('LabOrderDetail', { orderId: order?.orderId, order });
    else if (navigation?.canGoBack?.()) navigation.goBack();
  }, [viewModel, navigation]);

  // ── Where the booking stands, for the bar at the bottom ──
  const testCount = viewModel?.picked?.length ?? 0;
  const tests = t('homeCollection.testCount', { count: testCount });
  const tubes = viewModel?.totals?.lines?.length ?? 0;
  const fee = viewModel?.fee ?? 0;
  const fastingWords = (viewModel?.fastingTests ?? [])
    .map(item => t('homeCollection.needsFasting', { name: item?.itemName ?? '', time: item?.fasting ?? '' }))
    .join(' ');
  const bar: FooterState =
    step === 1
      ? {
          label: tests,
          strong: true,
          detail:
            tubes > 0
              ? t('homeCollection.tubesIncluded', { count: tubes, amount: formatTaka(viewModel?.totals?.instruments) })
              : '',
          amount: formatTaka(viewModel?.subtotal),
          hint: testCount ? [t('homeCollection.chargeLater'), fastingWords].filter(Boolean).join(' ') : '',
          action: t('homeCollection.continue'),
          onPress: () => setStep(2),
          enabled: !!viewModel?.canContinueTests,
        }
      : step === 2
        ? {
            // Why it cannot go on yet, else the tests and the area's charge.
            label: viewModel?.addressMissing
              ? t(viewModel.addressMissing)
              : fee > 0
                ? t('homeCollection.testsAndCharge', { tests, amount: formatTaka(fee) })
                : t('homeCollection.testsNoCharge', { tests }),
            amount: formatTaka(viewModel?.totals?.total),
            action: t('homeCollection.nextChooseTime'),
            onPress: () => setStep(3),
            enabled: !!viewModel?.canContinueAddress,
          }
        : step === 3
          ? {
              label: [visitDay(viewModel?.date, months, t), viewModel?.whenLabel || t('homeCollection.pickTime')]
                .filter(Boolean)
                .join(' · '),
              amount: formatTaka(viewModel?.totals?.total),
              action: t('homeCollection.continue'),
              onPress: () => setStep(4),
              enabled: !!viewModel?.canContinueTime,
            }
          : {
              label: t('homeCollection.total'),
              strong: true,
              amount: formatTaka(viewModel?.payable),
              big: true,
              action: t('homeCollection.confirmOrder'),
              onPress: place,
              enabled: !!viewModel?.canPlace,
              loading: !!viewModel?.isPlacing,
            };

  // Over the keyboard the bar needs no room for the gesture bar — and only the button is kept.
  const footerBottom = isKeyboardOpen ? 12 : insets.bottom + 12;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View ref={rootRef} onLayout={remeasure} style={[styles.container, { paddingBottom: overlap }]}>
        <ScreenHeader
          title={t('homeCollection.bookingTitle')}
          subtitle={t('homeCollection.stepOf', {
            step,
            total: STEPS.length,
            label: t(STEPS[step - 1]?.titleKey ?? ''),
          })}
          leading="back"
          onLeadingPress={goBack}
        />

        {/* ── All four steps: the ones done ticked, this one in bold, the rest still ahead ── */}
        <View style={styles.steps}>
          {STEPS.map((item, index) => {
            const number = index + 1;
            const reached = number <= step;
            return (
              <View key={item.labelKey} style={styles.stepItem}>
                <View style={[styles.stepBar, { backgroundColor: reached ? theme.colors.primary : theme.colors.outlineVariant }]} />
                <View style={styles.stepLabelRow}>
                  <Text
                    numberOfLines={1}
                    style={[styles.stepLabel, number === step && styles.bold, { color: reached ? ink : muted }]}
                  >
                    {t(item.labelKey)}
                  </Text>
                  {number < step ? <Icon name="check" size={12} color={ink} /> : null}
                </View>
              </View>
            );
          })}
        </View>

        {step === 1 ? <BookingTestsStep viewModel={viewModel} onAddFamily={openProfile} /> : null}
        {step === 2 ? <BookingAddressStep viewModel={viewModel} /> : null}
        {step === 3 ? <BookingTimeStep viewModel={viewModel} /> : null}
        {step === 4 ? <BookingReviewStep viewModel={viewModel} onEdit={setStep} /> : null}

        {/* ── Where it stands, and the way on ── */}
        <View
          style={[
            styles.footer,
            { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outlineVariant, paddingBottom: footerBottom },
          ]}
        >
          {isKeyboardOpen ? null : (
            <>
              <View style={styles.summary}>
                <View style={styles.flex}>
                  <Text
                    numberOfLines={2}
                    style={[
                      bar.strong ? styles.summaryStrong : styles.summaryText,
                      { color: bar.strong ? theme.colors.onSurface : muted },
                    ]}
                  >
                    {bar.label}
                  </Text>
                  {bar.detail ? (
                    <Text numberOfLines={1} style={[styles.summaryDetail, { color: muted }]}>
                      {bar.detail}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.amount, bar.big && styles.amountBig, { color: theme.colors.onSurface }]}>
                  {bar.amount}
                </Text>
              </View>
              {bar.hint ? (
                <Text numberOfLines={2} style={[styles.hint, { color: muted }]}>
                  {bar.hint}
                </Text>
              ) : null}
            </>
          )}
          <CustomButton
            onPress={bar.onPress}
            disabled={!bar.enabled}
            loading={bar.loading}
            style={styles.footerButton}
            labelStyle={styles.footerButtonLabel}
          >
            {bar.action}
          </CustomButton>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  bold: {
    fontFamily: fontFamilies.bold,
  },
  // Under the header, on the page — as the appointments tabs sit under theirs.
  steps: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    marginTop: -2,
    marginBottom: 14,
  },
  stepItem: {
    flex: 1,
    gap: 6,
  },
  stepBar: {
    height: 4,
    borderRadius: 2,
  },
  stepLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  stepLabel: {
    flexShrink: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  footer: {
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    boxShadow: '0px -4px 16px rgba(0, 0, 0, 0.06)',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryStrong: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  summaryText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
  },
  summaryDetail: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 1,
  },
  amount: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
  },
  amountBig: {
    fontSize: 20,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  footerButton: {
    borderRadius: 14,
    marginVertical: 0,
  },
  footerButtonLabel: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
});

export default NewLabOrderScreen;
