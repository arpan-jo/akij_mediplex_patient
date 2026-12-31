import React, { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/Ionicons';
import { CollectorMe } from '@app/core';
import { cardOutline, CustomDialog, fontFamilies, useAppTheme } from '@app/ui';
import { withAlpha } from '../../components/ai/aiPalette';
import { useSignOut } from '../../hooks/useSignOut';
import { GENERAL_MENU, MenuGrid, PATIENT_MENU, useOpenMenuItem } from '../common/more/moreMenu';
import { DashboardTone, useTone } from '../patient/dashboard/DashboardTiles';
import { DutyTrack } from './CollectorHeaders';
import { COLLECTOR_DONE } from './CollectorJobRow';

interface CollectorMoreTabProps {
  me: CollectorMe | null;
  /** A step is out (here or on a job screen): the duty switch waits. */
  dutyHeld: boolean;
  /** The duty call itself is out: the switch shows it working. */
  dutyBusy: boolean;
  onDutyChange: (onDuty: boolean) => void;
  onOpenProfile: () => void;
  showPatientMenu: boolean;
  onTogglePatientMenu: () => void;
}

/** The patient More's Settings entry (theme, language): a collector has no other way in. */
const SETTINGS_ITEM = GENERAL_MENU.find(item => item?.name === 'Settings');

/** A row of the "General" list: a tinted icon, its words, a chevron. */
const MenuRow = ({
  icon,
  tone,
  title,
  subtitle,
  chevron = 'chevron-forward',
  active = false,
  onPress,
}: {
  icon: string;
  tone: DashboardTone;
  title: string;
  subtitle?: string;
  chevron?: string;
  active?: boolean;
  onPress: () => void;
}) => {
  const theme = useAppTheme();
  const { ink, tint } = useTone(tone);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: chevron === 'chevron-forward' ? undefined : active }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.colors.surface, opacity: pressed ? 0.8 : 1 },
        active ? { borderWidth: 1.5, borderColor: theme.colors.primary } : null,
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: tint }]}>
        <Icon name={icon} size={20} color={ink} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: theme.colors.onSurface }]}>{title}</Text>
        {subtitle ? <Text style={[styles.rowSubtitle, { color: theme.colors.onSurfaceVariant }]}>{subtitle}</Text> : null}
      </View>
      <Icon name={chevron} size={18} color={theme.colors.onSurfaceVariant} />
    </Pressable>
  );
};

/**
 * The collector's "More": who they are, the duty switch, their profile,
 * Settings, the patient's own menu folded away behind one row (the portal's
 * "Show patient menu"), and Logout. The four tabs stay as they are while it is open.
 */
export const CollectorMoreTab = memo<CollectorMoreTabProps>(function CollectorMoreTab({
  me,
  dutyHeld,
  dutyBusy,
  onDutyChange,
  onOpenProfile,
  showPatientMenu,
  onTogglePatientMenu,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  // The patient tabs open afresh from here, so Back comes back to this tab.
  const openItem = useOpenMenuItem({ freshTabs: true });
  const signOut = useSignOut();
  const onDuty = !!me?.onDuty;
  const dutyLabel = onDuty ? t('collector.onDuty') : t('collector.offDuty');
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;

  // Logout asks first: signing out ends the account's other sessions too.
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const confirmLogout = useCallback(() => {
    setConfirmingLogout(false);
    signOut();
  }, [signOut]);

  // Brand teal in light; in dark its container tone — the patient's More card's rule.
  const cardColor = theme.dark ? theme.colors.primaryContainer : theme.colors.primary;
  const cardInk = theme.dark ? theme.colors.onPrimaryContainer : theme.colors.onPrimary;
  const glass = { backgroundColor: withAlpha(cardInk, 0.12) };
  // The mapped name is '' (never null) when the record has none: '?' then, not an empty square.
  const initials = (me?.name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .map(word => word.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <View style={styles.page}>
      <Pressable
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel={t('more.profile')}
        style={({ pressed }) => [styles.profile, { backgroundColor: cardColor, opacity: pressed ? 0.92 : 1 }]}
      >
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.secondary }]}>
            <Text style={[styles.avatarText, { color: theme.colors.onSecondary }]}>{initials}</Text>
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.name, { color: cardInk }]}>
              {me?.name || '—'}
            </Text>
            <Text numberOfLines={2} style={[styles.role, { color: cardInk }]}>
              {`${t('collector.phlebotomist')} · ${me?.zones ? me.zones : t('collector.allZones')}`}
            </Text>
          </View>
          <View style={[styles.chevron, glass]}>
            <Icon name="chevron-forward" size={16} color={cardInk} />
          </View>
        </View>
        <View style={styles.pills}>
          <View style={[styles.pill, { backgroundColor: theme.colors.secondary }]}>
            <View style={[styles.dot, { backgroundColor: onDuty ? COLLECTOR_DONE.dark[0] : withAlpha(theme.colors.onSecondary, 0.45) }]} />
            <Text style={[styles.pillText, { color: theme.colors.onSecondary }]}>{dutyLabel}</Text>
          </View>
          <View style={[styles.pill, glass]}>
            <Text style={[styles.pillText, { color: cardInk }]}>{t('collector.title')}</Text>
          </View>
        </View>
      </Pressable>

      <Text style={[styles.section, { color: theme.colors.onSurface }]}>{t('collector.duty')}</Text>
      <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
        <Pressable
          onPress={() => onDutyChange(!onDuty)}
          disabled={dutyHeld}
          accessibilityRole="switch"
          accessibilityLabel={dutyLabel}
          accessibilityState={{ checked: onDuty, disabled: dutyHeld, busy: dutyBusy }}
          style={[styles.dutyRow, { opacity: dutyHeld && !dutyBusy ? 0.6 : 1 }]}
        >
          <View style={[styles.iconTile, { backgroundColor: onDuty ? doneTint : theme.colors.surfaceVariant }]}>
            <Icon name="checkbox-outline" size={20} color={onDuty ? doneInk : theme.colors.onSurfaceVariant} />
          </View>
          <Text style={[styles.flex, styles.dutyText, { color: theme.colors.onSurface }]}>{dutyLabel}</Text>
          <DutyTrack
            on={onDuty}
            size="lg"
            offColor={theme.dark ? theme.colors.onSurfaceVariant : theme.colors.outline}
            busy={dutyBusy}
          />
        </Pressable>
        {/* Off for now, only the switch stays: how often the position is sent. Uncomment to show it again.
        <Text style={[styles.footnote, { color: theme.colors.onSurfaceVariant }]}>{t('collector.dutyFootnote')}</Text>
        */}
      </View>

      <Text style={[styles.section, { color: theme.colors.onSurface }]}>{t('more.sectionGeneral')}</Text>
      <MenuRow icon="person-outline" tone="brand" title={t('more.profile')} onPress={onOpenProfile} />
      {SETTINGS_ITEM ? (
        <MenuRow
          icon={SETTINGS_ITEM.icon}
          tone={SETTINGS_ITEM.tone}
          title={t(SETTINGS_ITEM.labelKey)}
          onPress={() => openItem(SETTINGS_ITEM)}
        />
      ) : null}
      <MenuRow
        icon="swap-horizontal-outline"
        tone="pink"
        title={showPatientMenu ? t('collector.menu.hidePatient') : t('collector.patientMenuShow')}
        subtitle={showPatientMenu ? t('collector.patientMenuOpenHint') : t('collector.patientMenuHint')}
        chevron={showPatientMenu ? 'chevron-up' : 'chevron-down'}
        active={showPatientMenu}
        onPress={onTogglePatientMenu}
      />
      {showPatientMenu ? (
        <>
          <Text style={[styles.section, { color: theme.colors.onSurface }]}>{t('collector.asPatient')}</Text>
          <MenuGrid items={PATIENT_MENU} onPress={openItem} />
        </>
      ) : null}

      <Pressable
        onPress={() => setConfirmingLogout(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, { backgroundColor: theme.colors.surface, opacity: pressed ? 0.8 : 1 }]}
      >
        <Icon name="log-out-outline" size={18} color={theme.colors.error} />
        <Text style={[styles.logoutText, { color: theme.colors.error }]}>{t('profile.logoutButton')}</Text>
      </Pressable>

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
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  page: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 14,
  },
  profile: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
  },
  name: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
  },
  role: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  chevron: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
  },
  section: {
    fontFamily: fontFamilies.bold,
    fontSize: 15,
    marginTop: 4,
    marginHorizontal: 2,
  },
  card: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
    ...cardOutline,
  },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dutyText: {
    fontFamily: fontFamilies.bold,
    fontSize: 14.5,
  },
  footnote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 19,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...cardOutline,
  },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  rowSubtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 2,
  },
  logout: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    ...cardOutline,
  },
  logoutText: {
    fontFamily: fontFamilies.bold,
    fontSize: 14.5,
  },
});

export default CollectorMoreTab;
