import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { getFileUrl, useStores } from '@app/core';
import { cardOutline, CustomAvatar, CustomDialog, fontFamilies, useAppTheme } from '@app/ui';
import { withAlpha } from '../../../components/ai/aiPalette';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useSignOut } from '../../../hooks/useSignOut';
import { TAB_BAR_CLEARANCE } from '../../../navigation/tabBarLayout';
import { useCollector } from '../../collector/CollectorContext';
import { GENERAL_MENU, MenuGrid, MenuItem, PATIENT_MENU, useOpenMenuItem } from './moreMenu';

/** The collector's menu, as the portal shows it to an account linked to a collector. */
const COLLECTOR_MENU: MenuItem[] = [
  { name: 'Collector', labelKey: 'collector.menu.jobs', icon: 'list-outline', tone: 'brand', screen: 'CollectorHome', collectorTab: 'jobs' },
  { name: 'Collector', labelKey: 'collector.menu.route', icon: 'map-outline', tone: 'green', screen: 'CollectorHome', collectorTab: 'route' },
  { name: 'Collector', labelKey: 'collector.menu.handover', icon: 'cash-outline', tone: 'amber', screen: 'CollectorHome', collectorTab: 'handover' },
  { name: 'Collector', labelKey: 'collector.menu.duty', icon: 'shield-checkmark-outline', tone: 'pink', screen: 'CollectorHome', collectorTab: 'me' },
];

/** The More tab: who is signed in, every section of the app as a grid, and Logout. */
export const MoreScreen = observer(() => {
  const { authStore, profileStore } = useStores();
  const collector = useCollector();
  const isCollector = collector?.status === 'collector';
  const openItem = useOpenMenuItem();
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
            <MenuGrid items={section.items} onPress={openItem} />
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
