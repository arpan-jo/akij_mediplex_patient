import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import {
  createBottomTabNavigator,
  BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { fontFamilies } from '@app/ui';
import { NavigatorScreenParams } from '@react-navigation/native';
import ProfileStackNavigator, {
  ProfileStackParamList,
} from './ProfileStackNavigator';
import FindDoctorsStackNavigator, {
  FindDoctorsStackParamList,
} from './FindDoctorsStackNavigator';
import AppointmentsStackNavigator, {
  AppointmentsStackParamList,
} from './AppointmentsStackNavigator';
import ReportsStackNavigator, {
  ReportsStackParamList,
} from './ReportsStackNavigator';
import MoreScreen from '../screens/common/more/MoreScreen';
import PatientDashboard from '../screens/patient/dashboard/PatientDashboard';
import StethoscopeIcon from '../components/StethoscopeIcon';
import { TAB_BAR_GAP } from './tabBarLayout';

export type TabParamList = {
  /** The portal's dashboard — where the app opens, as the portal does since 2026-11-07. */
  DashboardTab: undefined;
  HomeTab: NavigatorScreenParams<FindDoctorsStackParamList> | undefined;
  ActivityTab: NavigatorScreenParams<AppointmentsStackParamList> | undefined;
  ReportsTab: NavigatorScreenParams<ReportsStackParamList> | undefined;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList> | undefined;
  /** Every section of the app as a grid, and Logout. */
  MoreTab: undefined;
};

/**
 * A tab's icon: Ionicons names — outlined at rest, filled when the tab is open
 * — or the drawn stethoscope, which Ionicons lacks.
 */
export type TabIconName = { outline: string; filled: string } | 'stethoscope';

type TabConfig = {
  name: keyof TabParamList;
  titleKey: string;
  icon: TabIconName;
  component: React.ComponentType<any>;
  /**
   * A route with no button: the header avatar, the More tab, links and the
   * "complete your profile" prompt still open it.
   */
  hidden?: boolean;
};

/**
 * The tab bar — Home, Doctors, Appointments, Reports: what a patient opens
 * most, then More for everything else. Profile stays a tab route but has no button; the avatar at the top of
 * Home and Find Doctors opens it, as does More. Home comes first, so the
 * app opens on it, as the portal opens on its dashboard. The route names stay
 * as they were so existing `navigate('MainTabs', { screen: ... })` calls keep
 * working (`HomeTab` is Find Doctors, from before there was a home screen).
 * More's entries of the same names focus these tabs, so each screen exists
 * exactly once whichever entry point is used.
 */
export const TABS: TabConfig[] = [
  {
    name: 'DashboardTab',
    titleKey: 'tabs.home',
    icon: { outline: 'home-outline', filled: 'home' },
    component: PatientDashboard,
  },
  {
    name: 'HomeTab',
    titleKey: 'tabs.findDoctors',
    icon: 'stethoscope',
    component: FindDoctorsStackNavigator,
  },
  {
    name: 'ActivityTab',
    titleKey: 'tabs.appointments',
    icon: { outline: 'calendar-number-outline', filled: 'calendar-number' },
    component: AppointmentsStackNavigator,
  },
  {
    name: 'ReportsTab',
    titleKey: 'tabs.reports',
    icon: { outline: 'document-text-outline', filled: 'document-text' },
    component: ReportsStackNavigator,
  },
  {
    name: 'ProfileTab',
    titleKey: 'tabs.profile',
    icon: { outline: 'person-outline', filled: 'person' },
    component: ProfileStackNavigator,
    hidden: true,
  },
  {
    name: 'MoreTab',
    titleKey: 'tabs.more',
    icon: { outline: 'grid-outline', filled: 'grid' },
    component: MoreScreen,
  },
];

const TAB_BY_ROUTE: Record<string, TabConfig> = Object.fromEntries(
  TABS.map(tab => [tab.name, tab]),
);

const Tab = createBottomTabNavigator<TabParamList>();

interface TabItemProps {
  label: string;
  icon: TabIconName;
  isFocused: boolean;
  onPress: () => void;
  /** A count in the icon's corner — the collector's samples to hand over; none at 0. */
  badge?: number;
}

/** Unselected tabs: a step darker than the theme's muted grey, so 11px labels read easily. */
const inactiveOf = (dark: boolean) => (dark ? '#A3A9BE' : '#55595C');

const ICON_SIZE = 24;

const TabIcon = ({ icon, filled, color }: { icon: TabIconName; filled: boolean; color: string }) =>
  icon === 'stethoscope' ? (
    <StethoscopeIcon size={ICON_SIZE} color={color} filled={filled} />
  ) : (
    <Ionicons name={filled ? icon.filled : icon.outline} size={ICON_SIZE} color={color} />
  );

/** One tab: the icon sits on a soft teal pill that grows in when the tab opens. */
export const TabItem = ({ label, icon, isFocused, onPress, badge = 0 }: TabItemProps) => {
  const theme = useTheme();
  const progress = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: isFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isFocused, progress]);

  const inactive = inactiveOf(theme.dark);
  const tint = isFocused ? theme.colors.onPrimaryContainer : inactive;
  const count = Number.isFinite(badge) && badge > 0 ? Math.floor(badge) : 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={count ? `${label}, ${count}` : label}
      hitSlop={4}
      android_ripple={{ color: 'transparent' }}
      style={styles.item}
    >
      <View style={styles.iconWrap}>
        <Animated.View
          style={[
            styles.indicator,
            {
              backgroundColor: theme.colors.primaryContainer,
              opacity: progress,
              transform: [
                { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
              ],
            },
          ]}
        />
        <TabIcon icon={icon} filled={isFocused} color={tint} />
        {count ? (
          <View style={[styles.badge, { backgroundColor: theme.colors.error }]}>
            <Text style={[styles.badgeText, { color: theme.colors.onError }]}>{count > 99 ? '99+' : count}</Text>
          </View>
        ) : null}
      </View>
      {/* On a 360dp phone "Appointments" is wider than its tab — the label
          shrinks a little rather than end in "…". */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={[
          styles.label,
          {
            color: tint,
            fontFamily: isFocused ? fontFamilies.semibold : fontFamilies.medium,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

/** The floating card the tabs sit in — the patient's bar, and the collector's. */
export const FloatingTabBar = ({ children }: { children: React.ReactNode }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.surface,
          bottom: insets.bottom + TAB_BAR_GAP,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      {children}
    </View>
  );
};

const CustomTabBar = ({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) => {
  return (
    <FloatingTabBar>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const tab = TAB_BY_ROUTE[route.name];
        if (!tab || tab.hidden) {
          return null;
        }
        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        return (
          <TabItem
            key={route.key}
            label={(options.title ?? route.name) as string}
            icon={tab.icon}
            isFocused={isFocused}
            onPress={onPress}
          />
        );
      })}
    </FloatingTabBar>
  );
};

const renderTabBar = (props: BottomTabBarProps) => <CustomTabBar {...props} />;

export const TabNavigator = () => {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false }}
      // Back returns to the tab you came from — Profile, which has no button,
      // goes back to wherever its avatar was tapped rather than to Home.
      backBehavior="history"
    >
      {TABS.map(tab => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
          options={{ title: t(tab.titleKey) }}
        />
      ))}
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  // A card floating over the screen's foot: content scrolls on behind it.
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 26,
    elevation: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconWrap: {
    width: 52,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
  },
  label: {
    fontSize: 11,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fontFamilies.bold,
    fontSize: 10,
    lineHeight: 13,
  },
});

export default TabNavigator;
