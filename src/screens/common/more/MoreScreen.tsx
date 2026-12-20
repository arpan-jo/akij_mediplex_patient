import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { getFileUrl, useStores } from '@app/core';
import { cardOutline, CustomAvatar, CustomDialog, fontFamilies, useAppTheme } from '@app/ui';
import StethoscopeIcon from '../../../components/StethoscopeIcon';
import { withAlpha } from '../../../components/ai/aiPalette';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useSignOut } from '../../../hooks/useSignOut';
import type { CollectorTab } from '../../../navigation/CollectorStackNavigator';
import type { MainNavigationProp, MainParamList } from '../../../navigation/MainNavigator';
import { TAB_BAR_CLEARANCE } from '../../../navigation/tabBarLayout';
import type { TabParamList } from '../../../navigation/TabNavigator';
import { useCollector } from '../../collector/CollectorContext';
import { DashboardTone, useTone } from '../../patient/dashboard/DashboardTiles';

type MenuItem = {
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

/** The collector's menu, as the portal shows it to an account linked to a collector. */
const COLLECTOR_MENU: MenuItem[] = [
  { name: 'Collector', labelKey: 'collector.menu.jobs', icon: 'list-outline', tone: 'brand', screen: 'CollectorHome', collectorTab: 'jobs' },
  { name: 'Collector', labelKey: 'collector.menu.route', icon: 'map-outline', tone: 'green', screen: 'CollectorHome', collectorTab: 'route' },
  { name: 'Collector', labelKey: 'collector.menu.handover', icon: 'cash-outline', tone: 'amber', screen: 'CollectorHome', collectorTab: 'handover' },
  { name: 'Collector', labelKey: 'collector.menu.duty', icon: 'shield-checkmark-outline', tone: 'pink', screen: 'CollectorHome', collectorTab: 'me' },
];

/** The patient portal's menu, in the order of the web's sidebar. */
const PATIENT_MENU: MenuItem[] = [
  { name: 'MainTabs', labelKey: 'more.dashboard', icon: 'home-outline', tone: 'brand', tab: 'DashboardTab' },
  { name: 'MainTabs', labelKey: 'more.findDoctors', icon: 'stethoscope', tone: 'pink', tab: 'HomeTab', screen: 'PatientFindDoctorIndex' },
  { name: 'MainTabs', labelKey: 'more.appointments', icon: 'calendar-number-outline', tone: 'amber', tab: 'ActivityTab', screen: 'AppointmentsList' },
  { name: 'FollowUps', labelKey: 'more.followUps', icon: 'alarm-outline', tone: 'green', fresh: true },
  { name: 'Messages', labelKey: 'more.messages', icon: 'chatbubble-ellipses-outline', tone: 'brand', screen: 'MessagesList', badge: 'messages' },
  { name: 'Prescriptions', labelKey: 'more.prescriptions', icon: 'medkit-outline', tone: 'green', screen: 'MyPrescriptionsList' },
  { name: 'MainTabs', labelKey: 'more.reports', icon: 'document-text-outline', tone: 'amber', tab: 'ReportsTab', screen: 'ReportsHome' },
  // Visit Tracker has no menu item: Home's card is the way in (2026-12-08).
  { name: 'Vitals', labelKey: 'more.vitals', icon: 'fitness-outline', tone: 'pink' },
  // HOME-COLLECTION-OFF (2026-12-08): not in the menu until Home Collection goes to the client.
  // { name: 'HomeCollection', labelKey: 'more.homeCollection', icon: 'flask-outline', tone: 'green', screen: 'HomeCollectionList' },
  { name: 'Bills', labelKey: 'more.bills', icon: 'receipt-outline', tone: 'brand', screen: 'BillsList' },
];

/** The account's own entries — a collector keeps these while the patient's menu is folded away. */
const GENERAL_MENU: MenuItem[] = [
  { name: 'MainTabs', labelKey: 'more.profile', icon: 'person-outline', tone: 'brand', tab: 'ProfileTab', screen: 'ProfileMain' },
  { name: 'Notifications', labelKey: 'more.notifications', icon: 'notifications-outline', tone: 'amber', badge: 'notifications' },
  { name: 'Settings', labelKey: 'settings.title', icon: 'settings-outline', tone: 'green' },
];

/** One tile: a tinted icon over its label, with the unread count in the corner. */
const MenuTile = ({ item, badge, onPress }: { item: MenuItem; badge: number; onPress: (item: MenuItem) => void }) => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { ink, tint } = useTone(item?.tone);
  const label = t(item?.labelKey);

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
            <Icon name={item?.icon} size={23} color={ink} />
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

/** The More tab: who is signed in, every section of the app as a grid, and Logout. */
export const MoreScreen = observer(() => {
  const { authStore, profileStore, notificationStore } = useStores();
  const collector = useCollector();
  const isCollector = collector?.status === 'collector';
  const navigation = useNavigation();
  const signOut = useSignOut();
  const { t } = useTranslation();
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  // Logout asks first: signing out ends the account's other sessions too.
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const confirmLogout = useCallback(() => {
    setConfirmingLogout(false);
    signOut();
  }, [signOut]);

  /**
   * A tile opens its section — at the section's list when the section is a
   * stack. `pop` goes back to the list already in that stack: without it,
   * React Navigation 7 stacks a second list over a detail left open there, and
   * Back from that list reopens the old detail.
   */
  const openItem = useCallback(
    (item: MenuItem) => {
      const main = navigation?.getParent?.<MainNavigationProp>();
      const nested: any = item?.screen
        ? {
            screen: item.screen,
            pop: true,
            ...(item?.collectorTab ? { params: { tab: item.collectorTab, openedAt: Date.now() } } : {}),
          }
        : undefined;
      if (item?.tab) {
        main?.navigate?.('MainTabs', { screen: item.tab, params: nested } as MainParamList['MainTabs']);
      } else if (item?.name) {
        main?.navigate?.(item.name, nested ?? (item?.fresh ? { openedAt: Date.now() } : undefined));
      }
    },
    [navigation],
  );

  const badgeOf = (item: MenuItem): number =>
    item?.badge === 'messages'
      ? notificationStore?.unreadMessages ?? 0
      : item?.badge === 'notifications'
        ? notificationStore?.unreadCount ?? 0
        : 0;

  // A collector sees their own menu first; the patient's folds away behind
  // "Show patient menu", as on the portal.
  const sections = [
    ...(isCollector ? [{ titleKey: 'collector.menu.section', items: COLLECTOR_MENU }] : []),
    ...(!isCollector || collector?.showPatientMenu ? [{ titleKey: 'more.sectionMenu', items: PATIENT_MENU }] : []),
    { titleKey: 'more.sectionGeneral', items: GENERAL_MENU },
  ];

  const profile = profileStore?.patientProfileData;
  const displayName = profile?.fullName?.trim() || authStore?.user?.fullName?.trim() || t('common.na');
  const contactLine = authStore?.user?.email?.trim() || profile?.email?.trim() || profile?.phone?.trim() || '';
  const patientCode = profile?.patientCode?.trim() ?? '';
  const bloodType = profile?.bloodType?.trim() ?? '';

  // Brand teal in light; in dark its container tone — the sign-in hero's rule.
  const cardColor = theme.dark ? theme.colors.primaryContainer : theme.colors.primary;
  const cardInk = theme.dark ? theme.colors.onPrimaryContainer : theme.colors.onPrimary;
  const glass = { backgroundColor: withAlpha(cardInk, 0.14) };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + TAB_BAR_CLEARANCE }]}
      >
        <Pressable
          onPress={() => openItem(GENERAL_MENU[0])}
          accessibilityRole="button"
          accessibilityLabel={t('more.viewProfile')}
          style={({ pressed }) => [styles.profileCard, { backgroundColor: cardColor, opacity: pressed ? 0.92 : 1 }]}
        >
          <View style={styles.identity}>
            <CustomAvatar type="image" value={getFileUrl(profile?.photoUrl ?? '')} fallback={displayName} size={52} />
            <View style={styles.identityText}>
              <Text numberOfLines={1} style={[styles.name, { color: cardInk }]}>
                {displayName}
              </Text>
              {contactLine ? (
                <Text numberOfLines={1} style={[styles.contact, { color: cardInk }]}>
                  {contactLine}
                </Text>
              ) : null}
            </View>
            <View style={[styles.chevron, glass]}>
              <Icon name="chevron-forward" size={18} color={cardInk} />
            </View>
          </View>

          {/* A profile not saved yet has neither. */}
          {patientCode || bloodType ? (
            <View style={styles.chipRow}>
              {patientCode ? (
                <View style={[styles.chip, glass]}>
                  <MaterialIcon name="card-account-details-outline" size={12} color={cardInk} />
                  <Text numberOfLines={1} style={[styles.chipText, { color: cardInk }]}>
                    {patientCode}
                  </Text>
                </View>
              ) : null}
              {bloodType ? (
                <View style={[styles.chip, glass]}>
                  <Icon name="water-outline" size={12} color={cardInk} />
                  <Text style={[styles.chipText, { color: cardInk }]}>{bloodType}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </Pressable>

        {sections.map(section => (
          <View key={section.titleKey}>
            <Text style={[styles.sectionLabel, { color: theme.colors.onSurface }]}>{t(section.titleKey)}</Text>
            <View style={styles.grid}>
              {section.items.map(item => (
                <MenuTile key={item.labelKey} item={item} badge={badgeOf(item)} onPress={openItem} />
              ))}
            </View>
          </View>
        ))}

        {isCollector ? (
          <Pressable
            onPress={() => collector?.setShowPatientMenu?.(!collector?.showPatientMenu)}
            accessibilityRole="button"
            style={[styles.wideButton, { backgroundColor: theme.colors.surface }]}
          >
            <Icon name="swap-horizontal-outline" size={20} color={theme.colors.onPrimaryContainer} />
            <Text style={[styles.wideText, { color: theme.colors.onPrimaryContainer }]}>
              {t(collector?.showPatientMenu ? 'collector.menu.hidePatient' : 'collector.menu.showPatient')}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => setConfirmingLogout(true)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.wideButton, { backgroundColor: theme.colors.surface, opacity: pressed ? 0.75 : 1 }]}
        >
          <Icon name="log-out-outline" size={20} color={theme.colors.error} />
          <Text style={[styles.wideText, { color: theme.colors.error }]}>{t('profile.logoutButton')}</Text>
        </Pressable>
      </ScrollView>

      <CustomDialog
        visible={confirmingLogout}
        title={t('profile.logoutButton')}
        tone="danger"
        icon="logout"
        message={t('profile.logoutConfirm')}
        confirmText={t('profile.logoutButton')}
        cancelText={t('common.cancel')}
        onConfirm={confirmLogout}
        onDismiss={() => setConfirmingLogout(false)}
      />
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  profileCard: {
    borderRadius: 20,
    padding: 16,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  identityText: {
    flex: 1,
    marginHorizontal: 12,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 16.5,
  },
  contact: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 2,
    opacity: 0.85,
  },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  chipText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11.5,
    flexShrink: 1,
  },
  sectionLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    marginTop: 20,
    marginBottom: 10,
  },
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
  wideButton: {
    ...cardOutline,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    marginTop: 20,
  },
  wideText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
});

export default MoreScreen;
