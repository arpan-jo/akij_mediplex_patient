import React from 'react';
import { BottomTabNavigationProp, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigatorScreenParams } from '@react-navigation/native';
import TabNavigator, { TabParamList } from './TabNavigator';
import SettingsScreen from '../screens/common/settings/SettingsScreen';
import PatientFollowUpIndex from '../screens/patient/followUps/PatientFollowUpIndex';
import NotificationsScreen from '../screens/common/notifications/NotificationsScreen';
import { useUnreadNotificationsSync } from '../hooks/useUnreadNotifications';
import { useUnreadMessagesSync } from '../hooks/useUnreadMessages';
import { useMessageHub } from '../hooks/useMessageHub';
import { usePushNotifications } from '../hooks/usePushNotifications';
import SessionEndedDialog from '../components/SessionEndedDialog';
import MyPrescriptionsStackNavigator, {
  MyPrescriptionsStackParamList,
} from './MyPrescriptionsStackNavigator';
import BillsStackNavigator, { BillsStackParamList } from './BillsStackNavigator';
import TrackerStackNavigator, { TrackerStackParamList } from './TrackerStackNavigator';
import MessagesStackNavigator, { MessagesStackParamList } from './MessagesStackNavigator';
import HomeCollectionStackNavigator, {
  HomeCollectionStackParamList,
} from './HomeCollectionStackNavigator';
import PatientVitalsIndex from '../screens/patient/vitals/PatientVitalsIndex';
import CollectorStackNavigator, { CollectorStackParamList } from './CollectorStackNavigator';
// HOME-COLLECTION-OFF (2026-12-08): collector mode is off until Home Collection goes to the client. Back on: uncomment.
// import { CollectorProvider } from '../screens/collector/CollectorContext';
// import { navigationRef } from './navigationRef';

export type MainParamList = {
  MainTabs: NavigatorScreenParams<TabParamList> | undefined;
  Settings: undefined;
  Notifications: undefined;
  /** `openedAt` — opened from More or a notification: it starts on Upcoming, as the portal's page does. */
  FollowUps: { openedAt?: number } | undefined;
  Messages: NavigatorScreenParams<MessagesStackParamList> | undefined;
  Prescriptions:
    | NavigatorScreenParams<MyPrescriptionsStackParamList>
    | undefined;
  Vitals: undefined;
  /** Visit Tracker — where the patient is in the hospital now and when reports will be ready. */
  Tracker: NavigatorScreenParams<TrackerStackParamList> | undefined;
  HomeCollection: NavigatorScreenParams<HomeCollectionStackParamList> | undefined;
  Bills: NavigatorScreenParams<BillsStackParamList> | undefined;
  /** Collector mode — only for an account the hospital linked to a collector. */
  Collector: NavigatorScreenParams<CollectorStackParamList> | undefined;
};

/** Navigation as a section, or a tab's parent, has it: `MainTabs` and every section beside it. */
export type MainNavigationProp = BottomTabNavigationProp<MainParamList>;

/**
 * The one-time landing on the collector's screen — only from where sign-in puts everyone (the
 * dashboard). A notification tap that already opened an order or a message is left where it is.
 */
// HOME-COLLECTION-OFF (2026-12-08): no collector landing while collector mode is off.
// const openCollector = () => {
//   const ref = navigationRef as unknown as {
//     isReady?: () => boolean;
//     getCurrentRoute?: () => { name?: string } | undefined;
//     navigate?: (name: string, params?: object) => void;
//   };
//   const go = (tries: number) => {
//     if (ref?.isReady?.()) {
//       const at = ref?.getCurrentRoute?.()?.name;
//       if (!at || at === 'DashboardTab') ref?.navigate?.('Collector', { screen: 'CollectorHome', params: { tab: 'jobs' } });
//     } else if (tries > 0) setTimeout(() => go(tries - 1), 250);
//   };
//   go(20);
// };

/**
 * The tabs and the sections that open over them, each kept mounted once. The
 * ways in are the More tab, Home's cards and notifications, so it draws no bar.
 */
const Section = createBottomTabNavigator<MainParamList>();

const renderNoBar = () => null;

export const MainNavigator = () => {
  // Signed in from here down: the bell's count is read once on sign-in.
  useUnreadNotificationsSync();
  // …and the Messages badge, as the portal's menu keeps it.
  useUnreadMessagesSync();
  // A doctor's reply arrives at once over the portal's real-time channel; polling stays as the fallback.
  useMessageHub();
  // …and every notification reaches the phone as a push, even with the app closed.
  usePushNotifications();

  return (
    <>
      {/* HOME-COLLECTION-OFF (2026-12-08): without the provider no account is asked "collector?" (no collector/Me call) and
          everyone gets the patient's app. Back on: uncomment it and its closing tag below. */}
      {/* <CollectorProvider onCollector={openCollector}> */}
      <Section.Navigator
        tabBar={renderNoBar}
        screenOptions={{ headerShown: false }}
        // Back from any section is the tabs, on the tab it was opened from.
        backBehavior="firstRoute"
      >
        <Section.Screen name="MainTabs" component={TabNavigator} />
        <Section.Screen name="Settings" component={SettingsScreen} />
        <Section.Screen name="Notifications" component={NotificationsScreen} />
        <Section.Screen name="FollowUps" component={PatientFollowUpIndex} />
        <Section.Screen name="Messages" component={MessagesStackNavigator} />
        <Section.Screen
          name="Prescriptions"
          component={MyPrescriptionsStackNavigator}
        />
        <Section.Screen name="Vitals" component={PatientVitalsIndex} />
        <Section.Screen name="Tracker" component={TrackerStackNavigator} />
        <Section.Screen name="HomeCollection" component={HomeCollectionStackNavigator} />
        <Section.Screen name="Bills" component={BillsStackNavigator} />
        <Section.Screen name="Collector" component={CollectorStackNavigator} />
      </Section.Navigator>
      {/* </CollectorProvider> */}
      {/* Signed in only: a login ended elsewhere asks once to log out and sign in again. */}
      <SessionEndedDialog />
    </>
  );
};

export default MainNavigator;
