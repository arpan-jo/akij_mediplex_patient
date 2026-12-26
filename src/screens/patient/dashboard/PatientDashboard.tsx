import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  AppointmentSummary,
  LabOrder,
  TrackerPerson,
  dayPeriod,
  formatTaka,
  getFileUrl,
  greetingName,
  toISODate,
  useStores,
} from '@app/core';
import { CustomAvatar, CustomButton, cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import { images } from '../../../assets/images';
import LanguagePill from '../../../components/LanguagePill';
import NotificationBell from '../../../components/NotificationBell';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useSignOut } from '../../../hooks/useSignOut';
import { useRefreshUnreadNotifications } from '../../../hooks/useUnreadNotifications';
import { MainNavigationProp } from '../../../navigation/MainNavigator';
import { TAB_BAR_CLEARANCE } from '../../../navigation/tabBarLayout';
import TodayMedicinesPanel, { TodayMedicinesSummary } from '../myPrescriptions/TodayMedicinesPanel';
import TodayQueueCard from '../appointments/TodayQueueCard';
import HomeCollectionHomeCard from '../homeCollection/HomeCollectionHomeCard';
import { isLabOrderLive } from '../homeCollection/labOrderUi';
import { useLabOrders } from '../homeCollection/useLabOrders';
import { useTodayQueue } from '../appointments/useTodayQueue';
import { trackerCardOf } from '../tracker/trackerUi';
import { useTrackerPeople } from '../tracker/useTrackerPeople';
import {
  AllClearRow,
  AttentionItem,
  AttentionRows,
  MedicinesSummaryCard,
  PromoItem,
  QuickActionItem,
  QuickActions,
} from './DashboardTiles';
import NextAppointmentCard from './NextAppointmentCard';
import { useDashboard } from './useDashboard';
import VisitTrackerCard from './VisitTrackerCard';

/** No promo cards on Home at present — see `primaries`. */
const NO_PROMOS: PromoItem[] = [];

/** A heading over one part of the page, with an optional link at its end. */
const SectionTitle = ({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) => {
  const theme = useAppTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>{children}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.sectionAction, { color: theme.colors.onPrimaryContainer }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

/**
 * Home — the portal's patient dashboard, laid out for a phone: the logo and
 * a greeting, the way to a doctor, the quick ways in (under the Visit Tracker
 * while a hospital visit is going on), the next visit, today's queue, the
 * Visit Tracker and today's medicines in a line, what waits on the patient
 * (reports, money owed, messages — only what is not nought), and today's
 * medicines in short. Every figure is
 * the one the portal works out, from the same lists.
 */
export const PatientDashboard = observer(() => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { authStore, profileStore } = useStores();
  const viewModel = useDashboard();
  // Only the session-ended banner below signs out here — ended elsewhere, not by
  // this patient's Logout, so their follow-up reminders stay.
  const signOut = useSignOut({ keepReminders: true });

  /**
   * When every read failed, the banner says why and what helps: an ended
   * session (a bare 403 — this app, like the portal, does not sign out on it)
   * needs a log out and a fresh sign-in; no connection or any other failure, a retry.
   */
  const failureKind = viewModel?.failure ?? 'other';
  const failureView =
    failureKind === 'session'
      ? {
          icon: 'account-lock-outline',
          text: t('common.sessionEndedRelogin'),
          action: t('profile.logoutButton'),
          onAction: signOut,
        }
      : failureKind === 'offline'
        ? { icon: 'wifi-off', text: t('dashboard.loadFailed'), action: t('common.retry'), onAction: viewModel?.retry }
        : {
            icon: 'alert-circle-outline',
            text: t('dashboard.loadFailedRetry'),
            action: t('common.retry'),
            onAction: viewModel?.retry,
          };
  const queue = useTodayQueue();
  const tracker = useTrackerPeople();
  // Home collections still going, for their card; re-read often only while the collector's steps move.
  const labOrders = useLabOrders(undefined, isLabOrderLive);
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  /** Everything this page opens lives on the main navigator, the tabs among it. */
  const main = useCallback(
    () => navigation.getParent<MainNavigationProp>(),
    [navigation],
  );

  // The bell lives on this screen too: its count is read again each time it comes into view.
  const refreshUnread = useRefreshUnreadNotifications();
  useFocusEffect(
    useCallback(() => {
      refreshUnread();
    }, [refreshUnread]),
  );

  // "Good afternoon," then the first name — the header's greeting, as on Find Doctors.
  const userName =
    profileStore?.patientProfileData?.fullName?.trim() || authStore?.user?.fullName?.trim() || t('common.na');
  const photoUrl = getFileUrl(profileStore?.patientProfileData?.photoUrl ?? '');
  const greeting = t(`findDoctors.greeting.${dayPeriod()}`);
  const patientCode = profileStore?.patientProfileData?.patientCode?.trim() ?? '';
  const firstName = greetingName(profileStore?.patientProfileData?.fullName || authStore?.user?.fullName);

  // Every shortcut names its section's list, as the portal's links open the
  // page itself: a section left on an inner screen (a doctor, a thread, a
  // file) is taken back to its list instead of reopening that screen. `pop`
  // goes back to that list; without it React Navigation 7 stacks a second list
  // over the inner screen, and Back from it reopens the old screen.
  const openFindDoctors = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'HomeTab',
        params: { screen: 'PatientFindDoctorIndex', pop: true },
      }),
    [main],
  );
  // The header's search is not a field: it opens Find Doctors with its search
  // field focused, so the keyboard comes up as the patient expects.
  const openDoctorSearch = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'HomeTab',
        params: { screen: 'PatientFindDoctorIndex', params: { focusSearch: Date.now() }, pop: true },
      }),
    [main],
  );
  const openAppointments = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'ActivityTab',
        params: { screen: 'AppointmentsList', pop: true },
      }),
    [main],
  );
  const openAppointment = useCallback(
    (appointment: AppointmentSummary) => {
      if (!appointment?.id) return;
      main()?.navigate?.('MainTabs', {
        screen: 'ActivityTab',
        params: { screen: 'AppointmentDetails', params: { appointmentId: appointment.id }, initial: false },
      });
    },
    [main],
  );
  const openReports = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'ReportsTab',
        params: { screen: 'ReportsHome', pop: true },
      }),
    [main],
  );
  const { readySection } = viewModel;
  const openReadyReports = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'ReportsTab',
        params: { screen: 'ReportsHome', params: { open: { section: readySection, at: Date.now() } }, pop: true },
      }),
    [main, readySection],
  );
  const openBills = useCallback(
    () => main()?.navigate?.('Bills', { screen: 'BillsList', pop: true }),
    [main],
  );
  const openMessages = useCallback(
    () => main()?.navigate?.('Messages', { screen: 'MessagesList', pop: true }),
    [main],
  );
  const openPrescriptions = useCallback(
    () => main()?.navigate?.('Prescriptions', { screen: 'MyPrescriptionsList', pop: true }),
    [main],
  );
  const openVitals = useCallback(() => main()?.navigate?.('Vitals'), [main]);
  const openMembership = useCallback(() => main()?.navigate?.('Membership'), [main]);
  // Home is the only way into the Visit Tracker. A visit going on opens on its
  // person; with one person on the account the tracker opens on them anyway.
  const openTracker = useCallback(
    () => main()?.navigate?.('Tracker', { screen: 'TrackerHome', pop: true }),
    [main],
  );
  const trackerPeople = tracker.people;
  const openTrackerFor = useCallback(
    (person: TrackerPerson | null) => {
      if (!person?.patientId || (trackerPeople?.length ?? 0) <= 1) {
        openTracker();
        return;
      }
      main()?.navigate?.('Tracker', {
        screen: 'TrackerVisit',
        params: { patientId: person.patientId, name: person?.patientName ?? '' },
        initial: false,
      });
    },
    [main, openTracker, trackerPeople],
  );
  const openHomeCollection = useCallback(
    () => main()?.navigate?.('HomeCollection', { screen: 'HomeCollectionList', pop: true }),
    [main],
  );
  // The order itself, over the list — as its notification opens it: Back leads to the orders.
  const openLabOrder = useCallback(
    (order: LabOrder) => {
      if (!order?.orderId) return;
      main()?.navigate?.('HomeCollection', {
        screen: 'LabOrderDetail',
        params: { orderId: order?.orderId, order },
        initial: false,
      });
    },
    [main],
  );
  const openProfile = useCallback(
    () =>
      main()?.navigate?.('MainTabs', {
        screen: 'ProfileTab',
        params: { screen: 'ProfileMain', pop: true },
      }),
    [main],
  );
  const openNotifications = useCallback(() => main()?.navigate?.('Notifications'), [main]);

  const { pendingReports, readyReports, dueTotal, unreadMessages } = viewModel;
  // Every figure read and every one nought: one line in place of four zeros.
  const allClear =
    !viewModel?.isLoading &&
    !viewModel?.allFailed &&
    Boolean(viewModel?.figuresRead) &&
    (pendingReports ?? 0) === 0 &&
    (readyReports ?? 0) === 0 &&
    (dueTotal ?? 0) <= 0 &&
    (unreadMessages ?? 0) === 0;

  // Today's medicines, told by the panel further down, for the line up top.
  const [medsSummary, setMedsSummary] = useState<TodayMedicinesSummary | null>(null);
  const onMedsSummary = useCallback((summary: TodayMedicinesSummary | null) => {
    setMedsSummary(current =>
      current?.total === summary?.total &&
      current?.taken === summary?.taken &&
      current?.next?.slot === summary?.next?.slot &&
      current?.next?.time === summary?.next?.time
        ? current
        : summary,
    );
  }, []);

  // The line up top scrolls down to the panel itself.
  const scrollRef = useRef<ScrollView>(null);
  const bodyY = useRef(0);
  const medsY = useRef(0);
  const goToMedicines = useCallback(() => {
    scrollRef.current?.scrollTo?.({ y: Math.max(0, bodyY.current + medsY.current - insets.top - 8), animated: true });
  }, [insets.top]);

  const attention: AttentionItem[] = useMemo(() => {
    const items: (AttentionItem & { count: number })[] = [
      {
        key: 'pending',
        label: t('dashboard.reportsPending'),
        count: pendingReports ?? 0,
        value: String(pendingReports ?? 0),
        icon: 'file-clock-outline',
        tone: 'amber',
        // Where each waiting report is now and when it will be ready.
        onPress: openTracker,
      },
      {
        key: 'ready',
        label: t('dashboard.reportsReady'),
        count: readyReports ?? 0,
        value: String(readyReports ?? 0),
        icon: 'flask-outline',
        tone: 'green',
        onPress: openReadyReports,
      },
      {
        key: 'bills',
        label: t('dashboard.billsDue'),
        count: dueTotal ?? 0,
        value: formatTaka(dueTotal),
        icon: 'receipt',
        tone: 'rose',
        toned: true,
        onPress: openBills,
      },
      {
        key: 'messages',
        label: t('dashboard.unreadMessages'),
        count: unreadMessages ?? 0,
        value: String(unreadMessages ?? 0),
        icon: 'message-text-outline',
        tone: 'brand',
        badge: true,
        onPress: openMessages,
      },
    ];
    return items?.filter?.(item => (Number(item?.count) || 0) > 0) ?? [];
  }, [t, pendingReports, readyReports, dueTotal, unreadMessages, openTracker, openReadyReports, openBills, openMessages]);

  const shortcuts: QuickActionItem[] = useMemo(
    () => [
      // Membership: reward points for a member, the form to join for anyone else.
      {
        key: 'membership',
        label: t('dashboard.membership'),
        hint: t('dashboard.membershipHint'),
        icon: 'card-account-details-star-outline',
        tone: 'amber',
        onPress: openMembership,
      },
      // Tests at home: to the orders and "new order" (as in More).
      {
        key: 'homeCollection',
        label: t('dashboard.orderLabTest'),
        hint: t('dashboard.orderLabTestHint'),
        icon: 'flask-outline',
        tone: 'green',
        onPress: openHomeCollection,
      },
      { key: 'messages', label: t('dashboard.messageDoctor'), hint: t('dashboard.messageDoctorHint'), icon: 'message-text-outline', tone: 'brand', onPress: openMessages },
      {
        key: 'prescriptions',
        label: t('dashboard.prescriptions'),
        hint: t('dashboard.prescriptionsHint'),
        icon: 'clipboard-text-outline',
        tone: 'green',
        onPress: openPrescriptions,
      },
      { key: 'vitals', label: t('dashboard.vitals'), hint: t('dashboard.vitalsHint'), icon: 'heart-pulse', tone: 'pink', onPress: openVitals },
      { key: 'reports', label: t('dashboard.reports'), hint: t('dashboard.reportsHint'), icon: 'file-chart-outline', tone: 'amber', onPress: openReports },
    ],
    [t, openMessages, openPrescriptions, openVitals, openReports, openMembership, openHomeCollection],
  );

  // Cards on a wash above the shortcuts: none. Home Collection is a
  // shortcut, and its card while an order is going. Booking is not one of
  // them either: the next-appointment card, the header's search and the Find
  // Doctors tab already lead there.
  const primaries: PromoItem[] = NO_PROMOS;

  // A visit going on puts the tracker's coloured card first; at rest it is a
  // calm card after the next appointment.
  const trackerLive = Boolean(trackerCardOf(tracker?.people ?? [], toISODate(new Date()))?.person);
  const trackerCard = (
    <VisitTrackerCard
      people={tracker?.people ?? []}
      loaded={!tracker?.isLoading && tracker?.error === null}
      onOpen={openTrackerFor}
    />
  );
  const nextCard = (
    <NextAppointmentCard
      next={viewModel.next}
      isLoading={viewModel.isLoading}
      onOpen={openAppointment}
      onSeeAll={openAppointments}
      onBook={openFindDoctors}
    />
  );

  const refresh = useCallback(() => {
    viewModel.refresh();
    queue.refresh();
    tracker.reload();
    labOrders.refresh();
  }, [viewModel, queue, tracker, labOrders]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }}
        refreshControl={
          <RefreshControl
            refreshing={viewModel.isRefreshing}
            onRefresh={refresh}
            colors={[theme.colors.onPrimaryContainer]}
            tintColor={theme.colors.onPrimaryContainer}
            progressBackgroundColor={theme.colors.surface}
            progressViewOffset={insets.top}
          />
        }
      >
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <View style={styles.heroBar}>
            <View style={styles.flex}>
              {/* Drawn for a white ground, so it keeps one in dark mode. */}
              <View style={[styles.logoPlate, theme.dark && styles.logoPlateDark]}>
                <Image source={images.logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Akij Mediplex" />
              </View>
            </View>
            <LanguagePill />
            <NotificationBell onPress={openNotifications} />
          </View>

          <View style={styles.greetingRow}>
            <View style={styles.flex}>
              <Text numberOfLines={1} style={[styles.greeting, { color: theme.colors.onSurfaceVariant }]}>
                {firstName ? `${greeting},` : greeting}
              </Text>
              {firstName ? (
                <Text numberOfLines={1} style={[styles.name, { color: theme.colors.onSurface }]}>
                  {firstName}
                </Text>
              ) : null}
              {patientCode ? (
                <Text numberOfLines={1} style={[styles.patientCode, { color: theme.colors.onSurfaceVariant }]}>
                  {t('patientProfile.codeLabel', { code: patientCode })}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={openProfile} accessibilityRole="button" accessibilityLabel={t('profile.title')}>
              <CustomAvatar type="image" value={photoUrl} fallback={userName} size={50} />
            </Pressable>
          </View>

          {/* Looks like a search, and is one: Find Doctors opens with its field ready to type in. */}
          <Pressable
            onPress={openDoctorSearch}
            accessibilityRole="button"
            accessibilityLabel={t('findDoctors.searchPlaceholder')}
            style={({ pressed }) => [
              styles.search,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outlineVariant,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <Icon name="magnify" size={21} color={theme.colors.onSurfaceVariant} />
            <Text numberOfLines={1} style={[styles.searchText, { color: theme.colors.onSurfaceVariant }]}>
              {t('findDoctors.searchPlaceholder')}
            </Text>
          </Pressable>
        </View>

        <View
          style={styles.body}
          onLayout={event => {
            bodyY.current = event?.nativeEvent?.layout?.y ?? 0;
          }}
        >
          {/* While a visit is going on, where it stands comes first. */}
          {trackerLive ? trackerCard : null}
          {/* A home collection going: where it stands and the door code, until it is done. */}
          <HomeCollectionHomeCard
            orders={labOrders?.active ?? []}
            onOpenOrder={openLabOrder}
            onOpenAll={openHomeCollection}
          />
          {/* Today's tokens, when there is a visit today — as the portal puts them up top. */}
          <TodayQueueCard entries={queue.entries} style={styles.queue} />
          <QuickActions primaries={primaries} items={shortcuts} />

          {viewModel?.allFailed && !viewModel?.isLoading ? (
            <View style={[styles.failed, { backgroundColor: theme.colors.errorContainer }]}>
              <Icon name={failureView.icon} size={18} color={theme.colors.error} />
              <Text style={[styles.failedText, { color: theme.colors.onErrorContainer }]}>
                {failureView.text}
              </Text>
              <CustomButton mode="text" onPress={() => failureView.onAction?.()}>
                {failureView.action}
              </CustomButton>
            </View>
          ) : null}

          {nextCard}

          {trackerLive ? null : trackerCard}
          <MedicinesSummaryCard summary={medsSummary} onPress={goToMedicines} />

          {/* Only what is not nought; one line when nothing is; nothing said before the lists are read. */}
          {attention?.length || allClear || viewModel?.isLoading ? (
            <SectionTitle>{t('dashboard.needsAttention')}</SectionTitle>
          ) : null}
          {attention?.length ? (
            <AttentionRows items={attention} />
          ) : allClear ? (
            <AllClearRow />
          ) : viewModel?.isLoading ? (
            <View style={[styles.attentionLoading, { backgroundColor: theme.colors.surface }]}>
              <ActivityIndicator color={theme.colors.onPrimaryContainer} />
            </View>
          ) : null}

          <View
            style={styles.medsSection}
            onLayout={event => {
              medsY.current = event?.nativeEvent?.layout?.y ?? 0;
            }}
          >
            <SectionTitle action={t('dashboard.seeAll')} onAction={openPrescriptions}>
              {t('dashboard.todayMedicines')}
            </SectionTitle>
            <TodayMedicinesPanel patientCode={null} onSummary={onMedsSummary} compact />
          </View>
        </View>
      </ScrollView>
      {/* The page scrolls behind the status bar; a strip of its own colour keeps the clock readable. */}
      <View
        pointerEvents="none"
        style={[styles.statusBar, { height: insets.top, backgroundColor: theme.colors.background }]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  flex: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  heroBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoPlate: {
    alignSelf: 'flex-start',
  },
  logoPlateDark: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  // Keeps the logo's 640×254 shape.
  logo: {
    width: 91,
    height: 36,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 18,
  },
  greeting: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
  },
  name: {
    fontFamily: fontFamilies.semibold,
    fontSize: 22,
    lineHeight: 30,
  },
  patientCode: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  search: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginTop: 18,
  },
  searchText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 14.5,
  },
  body: {
    paddingHorizontal: 20,
    gap: 14,
  },
  // The page's own gap spaces the cards here.
  queue: {
    marginBottom: 0,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
  },
  sectionAction: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  medsSection: {
    gap: 14,
  },
  attentionLoading: {
    height: 64,
    borderRadius: 18,
    ...cardOutline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingLeft: 12,
    paddingVertical: 4,
  },
  failedText: {
    flex: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
});

export default PatientDashboard;
