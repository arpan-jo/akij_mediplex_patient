import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import { useStores } from '@app/core';
import { cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import StethoscopeIcon from '../../../components/StethoscopeIcon';
import type { CollectorTab } from '../../../navigation/CollectorStackNavigator';
import type { MainNavigationProp, MainParamList } from '../../../navigation/MainNavigator';
import type { TabParamList } from '../../../navigation/TabNavigator';
import { DashboardTone, useTone } from '../../patient/dashboard/DashboardTiles';

export type MenuItem = {
  name: keyof MainParamList;
  labelKey: string;
  /** An Ionicons name, or the drawn stethoscope Ionicons lacks. */
  icon: string;
  tone: DashboardTone;
  /** An entry that opens a tab. */
  tab?: keyof TabParamList;
  /**
   * The section's list, for a section that is a stack: the tile always opens
   * it, as the portal's sidebar opens the page itself — a doctor, a thread or
   * a file left open there is not reopened.
   */
  screen?: string;
  /** A one-screen section that starts afresh each time the tile opens it (Follow-ups on Upcoming). */
  fresh?: boolean;
  /** A count on the tile — unread messages or unread notifications. */
  badge?: 'messages' | 'notifications';
  /** A collector's section, opened on its tab. */
  collectorTab?: CollectorTab;
};

/** The patient portal's menu, in the order of the web's sidebar. */
export const PATIENT_MENU: MenuItem[] = [
  { name: 'MainTabs', labelKey: 'more.dashboard', icon: 'home-outline', tone: 'brand', tab: 'DashboardTab' },
  { name: 'MainTabs', labelKey: 'more.findDoctors', icon: 'stethoscope', tone: 'pink', tab: 'HomeTab', screen: 'PatientFindDoctorIndex' },
  { name: 'MainTabs', labelKey: 'more.appointments', icon: 'calendar-number-outline', tone: 'amber', tab: 'ActivityTab', screen: 'AppointmentsList' },
  { name: 'FollowUps', labelKey: 'more.followUps', icon: 'alarm-outline', tone: 'green', fresh: true },
  { name: 'Messages', labelKey: 'more.messages', icon: 'chatbubble-ellipses-outline', tone: 'brand', screen: 'MessagesList', badge: 'messages' },
  { name: 'Prescriptions', labelKey: 'more.prescriptions', icon: 'medkit-outline', tone: 'green', screen: 'MyPrescriptionsList' },
  { name: 'MainTabs', labelKey: 'more.reports', icon: 'document-text-outline', tone: 'amber', tab: 'ReportsTab', screen: 'ReportsHome' },
  // Visit Tracker has no menu item: Home's card is the way in (2026-12-08).
  { name: 'Vitals', labelKey: 'more.vitals', icon: 'fitness-outline', tone: 'pink' },
  { name: 'HomeCollection', labelKey: 'more.homeCollection', icon: 'flask-outline', tone: 'green', screen: 'HomeCollectionList' },
  { name: 'Bills', labelKey: 'more.bills', icon: 'receipt-outline', tone: 'brand', screen: 'BillsList' },
  { name: 'Membership', labelKey: 'more.membership', icon: 'ribbon-outline', tone: 'amber' },
];

/** The account's own entries — a collector keeps these while the patient's menu is folded away. */
export const GENERAL_MENU: MenuItem[] = [
  { name: 'MainTabs', labelKey: 'more.profile', icon: 'person-outline', tone: 'brand', tab: 'ProfileTab', screen: 'ProfileMain' },
  { name: 'Notifications', labelKey: 'more.notifications', icon: 'notifications-outline', tone: 'amber', badge: 'notifications' },
  { name: 'Settings', labelKey: 'settings.title', icon: 'settings-outline', tone: 'green' },
];

/**
 * Opens a menu entry's section — at the section's list when the section is a
 * stack. `pop` goes back to the list already in that stack: without it,
 * React Navigation 7 stacks a second list over a detail left open there, and
 * Back from that list reopens the old detail. Works from any screen whose
 * parent is the app's section navigator: a tab (More) or a section's stack
 * (the collector's screen).
 *
 * `freshTabs` — opened from outside the patient tabs (a collector's own
 * screens): the tabs start afresh on the one opened, so Back leaves them for
 * the screen it was opened from instead of walking back to the patient Home
 * left behind at sign-in — the browser's Back on the portal.
 */
export const useOpenMenuItem = ({ freshTabs = false }: { freshTabs?: boolean } = {}) => {
  const navigation = useNavigation();
  return useCallback(
    (item: MenuItem) => {
      const main = navigation?.getParent?.<MainNavigationProp>();
      const nested: any = item?.screen
        ? {
            screen: item.screen,
            pop: true,
            ...(item?.collectorTab ? { params: { tab: item.collectorTab, openedAt: Date.now() } } : {}),
          }
        : undefined;
      if (item?.tab && freshTabs) {
        main?.navigate?.('MainTabs', freshTabsState(item.tab, item?.screen));
      } else if (item?.tab) {
        main?.navigate?.('MainTabs', { screen: item.tab, params: nested } as MainParamList['MainTabs']);
      } else if (item?.name) {
        main?.navigate?.(item.name, nested ?? (item?.fresh ? { openedAt: Date.now() } : undefined));
      }
    },
    [navigation, freshTabs],
  );
};

/**
 * The patient tabs reset to one tab (at its first screen, when named): the
 * tab history then holds that tab alone, and Back from it goes up to the
 * screen the tabs were opened from.
 */
export const freshTabsState = (tab: string, screen?: string): MainParamList['MainTabs'] =>
  ({
    state: {
      index: 0,
      routes: [{ name: tab, ...(screen ? { state: { index: 0, routes: [{ name: screen }] } } : {}) }],
    },
  }) as MainParamList['MainTabs'];

/** One tile: a tinted icon over its label, with the unread count in the corner. */
export const MenuTile = ({ item, badge, onPress }: { item: MenuItem; badge: number; onPress: (item: MenuItem) => void }) => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { ink, tint } = useTone(item?.tone);
  const label = t(item?.labelKey ?? '');

  return (
    <View style={styles.cell}>
      <Pressable
        onPress={() => onPress(item)}
        accessibilityRole="button"
        accessibilityLabel={badge > 0 ? `${label}, ${badge}` : label}
        style={({ pressed }) => [styles.tile, { backgroundColor: theme.colors.surface, opacity: pressed ? 0.75 : 1 }]}
      >
        <View style={[styles.tileIcon, { backgroundColor: tint }]}>
          {item?.icon === 'stethoscope' ? (
            <StethoscopeIcon size={23} color={ink} />
          ) : (
            <Icon name={item?.icon ?? 'ellipse-outline'} size={23} color={ink} />
          )}
        </View>
        {/* "Appointments" is wider than a third of a 360dp phone — it shrinks a little rather than break. */}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.tileLabel, { color: theme.colors.onSurface }]}
        >
          {label}
        </Text>
        {badge > 0 ? (
          <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
            <Text style={[styles.badgeText, { color: theme.colors.onPrimary }]}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
};

/** Menu entries three to a row, each with its unread count. */
export const MenuGrid = observer(({ items, onPress }: { items: MenuItem[]; onPress: (item: MenuItem) => void }) => {
  const { notificationStore } = useStores();
  const badgeOf = (item: MenuItem): number =>
    item?.badge === 'messages'
      ? notificationStore?.unreadMessages ?? 0
      : item?.badge === 'notifications'
        ? notificationStore?.unreadCount ?? 0
        : 0;

  return (
    <View style={styles.grid}>
      {(items ?? []).map(item => (
        <MenuTile key={item?.labelKey} item={item} badge={badgeOf(item)} onPress={onPress} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  // Three to a row; the negative margin takes back the outer cells' gutter.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    margin: -5,
  },
  cell: {
    width: '33.333%',
    padding: 5,
  },
  tile: {
    ...cardOutline,
    borderRadius: 18,
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 6,
  },
  tileIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    textAlign: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
  },
});
