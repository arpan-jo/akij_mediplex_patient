import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollectorJob, dayPeriod, formatTaka, greetingName, toISODate } from '@app/core';
import { useAppTheme } from '@app/ui';
import { useFocusedStatusBar } from '../../hooks/useFocusedStatusBar';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { useMonthNames } from '../../hooks/useMonthNames';
import type { CollectorStackParamList, CollectorTab } from '../../navigation/CollectorStackNavigator';
import type { MainNavigationProp } from '../../navigation/MainNavigator';
import { FloatingTabBar, TabIconName, TabItem } from '../../navigation/TabNavigator';
import { TAB_BAR_CLEARANCE } from '../../navigation/tabBarLayout';
import RecordState from '../patient/reports/RecordState';
import { useCollector } from './CollectorContext';
import CollectorHandoverTab from './CollectorHandoverTab';
import { CollectorJobsHeader, CollectorTabHeader, HeaderStat } from './CollectorHeaders';
import CollectorJobsTab from './CollectorJobsTab';
import { freshTabsState } from '../common/more/moreMenu';
import CollectorMoreTab from './CollectorMoreTab';
import CollectorRouteTab from './CollectorRouteTab';
import { dayCounts, doneJobs, handoverSummary, jobsWaitingForDesk, newJobs, visitsAhead } from './collectorUi';
import { useCollectorActions } from './useCollectorActions';
import { useCollectorJobs } from './useCollectorJobs';

/** The collector's own bottom bar — the patient's bar, with these four tabs. */
const TABS: { key: CollectorTab; labelKey: string; icon: TabIconName }[] = [
  { key: 'jobs', labelKey: 'collector.tab.jobs', icon: { outline: 'clipboard-outline', filled: 'clipboard' } },
  { key: 'route', labelKey: 'collector.tab.route', icon: { outline: 'map-outline', filled: 'map' } },
  { key: 'handover', labelKey: 'collector.tab.handover', icon: { outline: 'cash-outline', filled: 'cash' } },
  { key: 'me', labelKey: 'collector.tab.more', icon: { outline: 'grid-outline', filled: 'grid' } },
];

/**
 * Collector mode, as the portal's collector page: the jobs (new ones to accept,
 * the visits ahead, open ones to take, what was collected), the day's route,
 * the handover of samples and cash, and More — the duty switch, the profile,
 * the patient's own menu and Logout — each a tab of the collector's own bar.
 */
export const CollectorHomeScreen = () => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const months = useMonthNames();
  const keyboard = useKeyboardHeight();
  const navigation = useNavigation<NativeStackNavigationProp<CollectorStackParamList>>();
  const route = useRoute<RouteProp<CollectorStackParamList, 'CollectorHome'>>();
  const { me, here, status, showPatientMenu, setShowPatientMenu } = useCollector();
  const viewModel = useCollectorJobs();
  const actions = useCollectorActions({ onJob: viewModel.replaceJob, onChanged: viewModel.reload });
  const [tab, setTab] = useState<CollectorTab>(route?.params?.tab ?? 'jobs');
  // The jobs tab's deep teal runs up behind the status bar; the others are light in the light theme.
  useFocusedStatusBar(tab === 'jobs' || theme.dark ? 'light-content' : 'dark-content');

  // A menu row asks for a tab.
  const askedTab = route?.params?.tab;
  const askedAt = route?.params?.openedAt;
  useEffect(() => {
    if (askedTab) setTab(askedTab);
  }, [askedTab, askedAt]);

  // The open tab is kept in the route, so a menu row's tab is the one shown.
  useEffect(() => {
    if (route?.params?.tab !== tab) navigation?.setParams?.({ tab });
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  // The desk unlinked this account: collector mode closes, as the portal's menu does.
  useEffect(() => {
    if (status === 'patient') {
      // A reset, not a navigate: the collector screen must not stay behind for Back to find.
      navigation?.getParent?.<MainNavigationProp>()?.reset?.({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'DashboardTab' } }],
      });
    }
  }, [status, navigation]);

  // Back on Route, Handover or More goes to Jobs, as the patient's tabs go Home;
  // on Jobs it leaves the app (the portal sends a collector back to /collector).
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (tab !== 'jobs') {
          setTab('jobs');
          return true;
        }
        if (status !== 'collector') return false;
        BackHandler.exitApp();
        return true;
      });
      return () => subscription?.remove?.();
    }, [tab, status]),
  );

  const data = viewModel?.data ?? null;
  const today = toISODate(new Date());

  const fresh = useMemo(() => newJobs(data), [data]);
  const ahead = useMemo(() => visitsAhead(data, today), [data, today]);
  const waiting = useMemo(() => jobsWaitingForDesk(data), [data]);
  const done = useMemo(() => doneJobs(data, today), [data, today]);
  const handover = useMemo(() => handoverSummary(data), [data]);
  const counts = useMemo(() => dayCounts(data), [data]);
  const todaysVisits = useMemo(
    () => (data?.jobs ?? []).filter(job => ['assigned', 'on_the_way'].includes(job?.status ?? '')),
    [data],
  );

  const openJob = useCallback(
    (job: CollectorJob) => {
      if (job?.orderId) navigation.navigate('CollectorJob', { orderId: job.orderId, job });
    },
    [navigation],
  );

  const claim = useCallback(
    async (job: CollectorJob) => {
      const taken = await actions.claim(job);
      if (taken?.orderId) openJob(taken);
    },
    [actions, openJob],
  );

  const openProfile = useCallback(
    () =>
      navigation
        ?.getParent?.<MainNavigationProp>()
        // Afresh, so Back from Profile comes back here, not to the patient Home.
        ?.navigate?.('MainTabs', freshTabsState('ProfileTab', 'ProfileMain')),
    [navigation],
  );

  const setDuty = useCallback(
    (onDuty: boolean) => {
      actions.setDuty(onDuty);
    },
    [actions],
  );
  const showHandover = useCallback(() => setTab('handover'), []);
  const togglePatientMenu = useCallback(
    () => setShowPatientMenu?.(!showPatientMenu),
    [showPatientMenu, setShowPatientMenu],
  );

  const greeting = [t(`findDoctors.greeting.${dayPeriod()}`), greetingName(me?.name)].filter(Boolean).join(', ');
  // "Assigned" opens nothing: its list is the tab it sits on.
  const stats: HeaderStat[] = [
    { key: 'assigned', label: t('collector.assigned'), value: data ? String(data?.jobs?.length ?? 0) : '—' },
    {
      key: 'collected',
      label: t('collector.collected'),
      value: data ? String(done.today.length) : '—',
      onPress: showHandover,
    },
    {
      key: 'cash',
      label: t('collector.cashInHand'),
      value: data ? formatTaka(data?.cashInHand ?? 0) : '—',
      onPress: showHandover,
    },
  ];

  const loadState =
    viewModel?.isLoading && !data ? (
      <RecordState loading />
    ) : viewModel?.error !== null && !data ? (
      <RecordState
        isError
        title={viewModel?.error || t('collector.loadFailed')}
        actionLabel={t('common.retry')}
        onAction={viewModel.retry}
      />
    ) : null;

  const body =
    tab === 'me' ? (
      <CollectorMoreTab
        me={me}
        dutyHeld={actions.isBusy()}
        dutyBusy={actions.isBusy('duty')}
        onDutyChange={setDuty}
        onOpenProfile={openProfile}
        showPatientMenu={showPatientMenu}
        onTogglePatientMenu={togglePatientMenu}
      />
    ) : loadState ? (
      <View style={styles.state}>{loadState}</View>
    ) : tab === 'jobs' ? (
      <CollectorJobsTab
        data={data}
        fresh={fresh}
        ahead={ahead}
        waiting={waiting}
        done={done}
        handoverOrders={handover.orders}
        months={months}
        here={here}
        onDuty={!!me?.onDuty}
        readAt={viewModel?.readAt ?? null}
        isRefreshing={!!viewModel?.isRefreshing}
        actions={actions}
        onRefresh={viewModel.refresh}
        onOpenJob={openJob}
        onClaim={claim}
        onHandover={showHandover}
      />
    ) : tab === 'route' ? (
      <CollectorRouteTab visits={todaysVisits} here={here} onOpenJob={openJob} />
    ) : (
      <CollectorHandoverTab
        toHandOver={data?.toHandOver ?? []}
        handover={handover}
        counts={counts}
        actions={actions}
        onOpenJob={openJob}
      />
    );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {tab === 'route' ? (
        <CollectorTabHeader
          title={t('collector.routeTitle')}
          subtitle={t('collector.routeSubtitle', { count: todaysVisits.length })}
        />
      ) : tab === 'handover' ? (
        <CollectorTabHeader title={t('collector.tab.handover')} subtitle={t('collector.handoverHint')} />
      ) : null}
      {/* A tab opens at its top: one scroll view per tab. */}
      <ScrollView
        key={tab}
        style={styles.flex}
        contentContainerStyle={{
          paddingTop: tab === 'me' ? insets.top : 0,
          // The keyboard (a reason to type) covers the bar; otherwise the content clears the floating bar.
          paddingBottom: keyboard > 0 ? keyboard + 24 : insets.bottom + TAB_BAR_CLEARANCE,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          tab === 'me' ? undefined : (
            <RefreshControl
              refreshing={!!viewModel?.isRefreshing}
              onRefresh={viewModel.refresh}
              colors={[theme.colors.onPrimaryContainer]}
              tintColor={theme.colors.onPrimaryContainer}
              progressBackgroundColor={theme.colors.surface}
              progressViewOffset={tab === 'jobs' ? insets.top : 0}
            />
          )
        }
      >
        {tab === 'jobs' ? (
          <CollectorJobsHeader
            greeting={greeting}
            title={t('collector.menu.jobs')}
            onDuty={!!me?.onDuty}
            dutyHeld={actions.isBusy()}
            dutyBusy={actions.isBusy('duty')}
            onDutyChange={setDuty}
            stats={stats}
          />
        ) : null}
        {body}
      </ScrollView>
      {/* The status bar keeps its colour while the page scrolls under it. */}
      {tab === 'jobs' || tab === 'me' ? (
        <View
          pointerEvents="none"
          style={[
            styles.statusBar,
            { height: insets.top, backgroundColor: tab === 'jobs' ? theme.colors.secondary : theme.colors.background },
          ]}
        />
      ) : null}
      {keyboard > 0 ? null : (
        <FloatingTabBar>
          {TABS.map(item => (
            <TabItem
              key={item.key}
              label={t(item.labelKey)}
              icon={item.icon}
              isFocused={tab === item.key}
              onPress={() => setTab(item.key)}
              badge={item.key === 'handover' ? handover.orders : 0}
            />
          ))}
        </FloatingTabBar>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  state: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});

export default CollectorHomeScreen;
