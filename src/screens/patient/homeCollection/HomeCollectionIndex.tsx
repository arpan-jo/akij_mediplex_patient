import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { LabOrder } from '@app/core';
import { cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { HomeCollectionStackParamList } from '../../../navigation/HomeCollectionStackNavigator';
import RecordState from '../reports/RecordState';
import LabOrderCard from './LabOrderCard';
import { useLabOrders } from './useLabOrders';

/** The portal's "how it works", in three steps. */
const HOW_IT_WORKS = ['homeCollection.how.pickTitle', 'homeCollection.how.whereTitle', 'homeCollection.how.comeTitle'];

type OrdersTab = 'active' | 'past';

/** Past orders shown before "show all" — as many as the portal lists. */
export const PAST_PREVIEW = 6;

/**
 * Home Collection — lab tests ordered online and collected at home, as the
 * portal runs it. A new booking from the header; the orders still going and
 * the ones done with on two tabs; under the going ones, how it works.
 */
export const HomeCollectionIndex = () => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const months = useMonthNames();
  const navigation = useNavigation<NativeStackNavigationProp<HomeCollectionStackParamList>>();
  const viewModel = useLabOrders();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  const muted = theme.colors.onSurfaceVariant;
  const active = viewModel?.active ?? [];
  const past = viewModel?.past ?? [];
  const total = viewModel?.orders?.length ?? 0;
  // Until a tab is picked: the going orders, or the past ones when nothing is going.
  const [picked, setPicked] = useState<OrdersTab | null>(null);
  const [allPast, setAllPast] = useState(false);
  const tab: OrdersTab = picked ?? (active.length || !past.length ? 'active' : 'past');

  const openNew = useCallback(() => navigation.navigate('NewLabOrder'), [navigation]);
  const openOrder = useCallback(
    (order: LabOrder) => {
      if (!order?.orderId) return;
      navigation.navigate('LabOrderDetail', { orderId: order?.orderId ?? 0, order });
    },
    [navigation],
  );

  const tabs: { key: OrdersTab; label: string; count: number }[] = [
    { key: 'active', label: t('homeCollection.tabActive'), count: active.length },
    { key: 'past', label: t('homeCollection.tabPast'), count: past.length },
  ];
  const pastShown = allPast ? past : past.slice(0, PAST_PREVIEW);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader
        title={t('homeCollection.title')}
        subtitle={viewModel?.isLoading || viewModel?.error !== null ? t('homeCollection.subtitle') : t('homeCollection.orderCount', { count: total })}
        leading="back"
        right={
          <Pressable
            onPress={openNew}
            accessibilityRole="button"
            style={({ pressed }) => [styles.bookNew, { backgroundColor: theme.colors.primary, opacity: pressed ? 0.9 : 1 }]}
          >
            <Icon name="plus" size={15} color={theme.colors.onPrimary} />
            <Text style={[styles.bookNewText, { color: theme.colors.onPrimary }]}>{t('homeCollection.newBooking')}</Text>
          </Pressable>
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={viewModel?.isRefreshing ?? false}
            onRefresh={viewModel?.refresh}
            colors={[theme.colors.onPrimaryContainer]}
            tintColor={theme.colors.onPrimaryContainer}
            progressBackgroundColor={theme.colors.surface}
          />
        }
      >
        {viewModel?.isLoading ? (
          <RecordState loading />
        ) : viewModel?.error !== null ? (
          <RecordState
            isError
            title={t('homeCollection.loadFailed')}
            hint={viewModel?.error || t('reports.recordsLoadFailedHint')}
            actionLabel={t('reports.tryAgain')}
            onAction={viewModel?.retry}
          />
        ) : (
          <>
            {/* ── Going and past, as the portal's two lists ── */}
            <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: theme.colors.surfaceVariant }]}>
              {tabs.map(item => {
                const selected = tab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setPicked(item.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={[styles.tab, selected ? [styles.tabSelected, { backgroundColor: theme.colors.surface }] : null]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[styles.tabText, { color: selected ? theme.colors.onSurface : muted }]}
                    >
                      {item.label}
                    </Text>
                    <View
                      style={[
                        styles.countBadge,
                        { backgroundColor: selected ? theme.colors.primary : theme.colors.outlineVariant },
                      ]}
                    >
                      <Text style={[styles.countText, { color: selected ? theme.colors.onPrimary : muted }]}>
                        {item.count}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {tab === 'active' ? (
              <>
                {active.length ? (
                  active.map(order => <LabOrderCard key={order?.orderId} order={order} months={months} onOpen={openOrder} />)
                ) : (
                  <RecordState
                    icon="flask-outline"
                    title={total ? t('homeCollection.noActive') : t('homeCollection.emptyTitle')}
                    hint={t('homeCollection.emptyHint')}
                    actionLabel={t('homeCollection.book')}
                    actionIcon="plus"
                    actionMode="contained"
                    onAction={openNew}
                  />
                )}

                {/* ── How it works ── */}
                <View style={[styles.how, { backgroundColor: theme.colors.surface }]}>
                  <Text style={[styles.howTitle, { color: theme.colors.onSurface }]}>{t('homeCollection.howTitle')}</Text>
                  <View style={styles.howSteps}>
                    {HOW_IT_WORKS.map((key, index) => (
                      <View key={key} style={[styles.howStep, { backgroundColor: theme.colors.background }]}>
                        <View style={[styles.howNumber, { backgroundColor: theme.colors.primaryContainer }]}>
                          <Text style={[styles.howNumberText, { color: theme.colors.onPrimaryContainer }]}>{index + 1}</Text>
                        </View>
                        <Text style={[styles.howText, { color: theme.colors.onSurface }]}>{t(key)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            ) : past.length ? (
              <>
                {pastShown.map(order => (
                  <LabOrderCard key={order?.orderId} order={order} months={months} onOpen={openOrder} />
                ))}
                {!allPast && past.length > PAST_PREVIEW ? (
                  <Pressable
                    onPress={() => setAllPast(true)}
                    accessibilityRole="button"
                    hitSlop={6}
                    style={({ pressed }) => [styles.showAll, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Text style={[styles.showAllText, { color: theme.colors.onPrimaryContainer }]}>
                      {t('homeCollection.showAllOrders', { count: past.length })}
                    </Text>
                    <Icon name="chevron-down" size={18} color={theme.colors.onPrimaryContainer} />
                  </Pressable>
                ) : null}
              </>
            ) : (
              <RecordState icon="history" title={t('homeCollection.noPast')} />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 14,
    flexGrow: 1,
  },
  bookNew: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    paddingLeft: 10,
    paddingRight: 14,
    paddingVertical: 8,
  },
  bookNewText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 11,
  },
  tabSelected: {
    boxShadow: '0px 1px 3px rgba(16, 24, 40, 0.12)',
  },
  tabText: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11.5,
  },
  how: {
    borderRadius: 18,
    padding: 16,
    gap: 12,
    ...cardOutline,
  },
  howTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14.5,
  },
  howSteps: {
    flexDirection: 'row',
    gap: 8,
  },
  howStep: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 6,
  },
  howNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howNumberText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
  },
  howText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  showAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  showAllText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13.5,
  },
});

export default HomeCollectionIndex;
