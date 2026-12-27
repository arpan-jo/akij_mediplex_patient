import React, { memo } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { LAB_ORDER_STEPS, LabOrder, hasCollectorArrived, labOrderStepIndex, showsLabOrderOtp } from '@app/core';
import { fontFamilies } from '@app/ui';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { OTP_CARD } from './LabOrderCard';
import { nextStepText, orderNumber, orderTitle, pickHomeOrder, slotShort, statusLabel, visitDay } from './labOrderUi';
import { useLabOrderTrack } from './useLabOrderTrack';

interface HomeCollectionHomeCardProps {
  /** The account's orders still going; nothing shows without one. */
  orders: LabOrder[];
  onOpenOrder: (order: LabOrder) => void;
  /** More than one going: a line under the card leads to the list of them. */
  onOpenAll: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Home's card for a home collection still going — only while there is one:
 * where it stands, the visit, the door code while the collector still needs
 * it (and no other order needs one), how far along it is and what comes next,
 * who collects and, while on the way with a live position, about how many
 * minutes off. The card opens the order it shows; with others going, a line
 * under it says how many and opens the list.
 */
export const HomeCollectionHomeCard = memo<HomeCollectionHomeCardProps>(function HomeCollectionHomeCard({
  orders,
  onOpenOrder,
  onOpenAll,
  style,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const months = useMonthNames();
  const order = pickHomeOrder(orders);
  const live = order?.status === 'on_the_way' && !hasCollectorArrived(order);
  const { track } = useLabOrderTrack(order?.orderId ?? 0, live);
  if (!order) return null;

  const others = Math.max(0, (orders?.length ?? 0) - 1);
  const eta = track?.live && (track?.etaMinutes ?? -1) >= 0 ? Math.round(track?.etaMinutes ?? 0) : null;
  const step = labOrderStepIndex(order);
  const total = LAB_ORDER_STEPS.length;
  const progress = Math.max(0, Math.min(1, (step + 1) / total));
  // The bar alone said nothing: the step it stands for, and what happens next.
  const next = nextStepText(order, t);
  const stepCount = step >= 0 ? t('homeCollection.stepShort', { step: step + 1, total }) : '';
  const headline = live ? t('homeCollection.homeOnTheWay') : statusLabel(order, t);
  const when = [t('homeCollection.title'), visitDay(order?.preferredDate, months, t), slotShort(order?.preferredTime, t)]
    .filter(Boolean)
    .join(' · ');
  // The door code only when it can be for no other order: with two waiting on one,
  // the list shows each beside its own order.
  const otpOrders = (orders ?? []).filter(row => showsLabOrderOtp(row)).length;
  const otp = otpOrders === 1 && showsLabOrderOtp(order) ? order?.otp ?? '' : '';
  const who =
    [order?.collectorName, eta !== null ? t('homeCollection.etaShort', { count: eta }) : ''].filter(Boolean).join(' · ') ||
    orderTitle(order) ||
    orderNumber(order);
  const action = live ? t('homeCollection.liveTrack') : t('homeCollection.details');
  const moreText = others > 0 ? t('homeCollection.moreOrders', { count: others }) : '';

  return (
    <View style={[styles.card, { backgroundColor: OTP_CARD.ground }, theme.dark && styles.cardDark, style]}>
      <Pressable
        onPress={() => onOpenOrder(order)}
        accessibilityRole="button"
        accessibilityLabel={[headline, when, otp ? `${t('homeCollection.otp')} ${otp.split('').join(' ')}` : '', next, who]
          .filter(Boolean)
          .join(', ')}
        style={({ pressed }) => [styles.main, { opacity: pressed ? 0.9 : 1 }]}
      >
        <View style={styles.top}>
          <View style={styles.icon}>
            <Icon name="test-tube" size={22} color={OTP_CARD.accent} />
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.when, { color: OTP_CARD.label }]}>
              {when}
            </Text>
            <Text numberOfLines={2} style={[styles.headline, { color: OTP_CARD.ink }]}>
              {headline}
            </Text>
          </View>
          {otp ? (
            <View style={styles.otp}>
              <Text style={[styles.otpLabel, { color: OTP_CARD.label }]}>{t('homeCollection.otp')}</Text>
              <Text style={[styles.otpValue, { color: OTP_CARD.ink }]}>{otp}</Text>
            </View>
          ) : null}
        </View>

        <View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: OTP_CARD.accent }]} />
          </View>
          {next || stepCount ? (
            <View style={styles.stepRow}>
              <Text numberOfLines={1} style={[styles.flex, styles.next, { color: OTP_CARD.label }]}>
                {next}
              </Text>
              {stepCount ? <Text style={[styles.next, { color: OTP_CARD.label }]}>{stepCount}</Text> : null}
            </View>
          ) : null}
        </View>

        <View style={styles.bottom}>
          <Text numberOfLines={1} style={[styles.flex, styles.who, { color: OTP_CARD.ink }]}>
            {who}
          </Text>
          <Text style={[styles.action, { color: OTP_CARD.accent }]}>{`${action} ›`}</Text>
        </View>
      </Pressable>

      {/* Others going too: how many, and the list — apart from the card, which opens its own order. */}
      {moreText ? (
        <Pressable
          onPress={onOpenAll}
          accessibilityRole="button"
          accessibilityLabel={moreText}
          style={({ pressed }) => [styles.more, { opacity: pressed ? 0.75 : 1 }]}
        >
          <Icon name="format-list-bulleted" size={16} color={OTP_CARD.label} />
          <Text numberOfLines={1} style={[styles.flex, styles.moreText, { color: OTP_CARD.ink }]}>
            {moreText}
          </Text>
          <Icon name="chevron-right" size={18} color={OTP_CARD.accent} />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  // The edge is there in both themes, only its colour changes: taking a border off a card that
  // clips its corners left the card blank after dark → light, until the app was restarted.
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  // Dark on dark: a faint teal edge keeps the card apart from the page.
  cardDark: {
    borderColor: 'rgba(44, 206, 214, 0.28)',
  },
  main: {
    padding: 16,
    gap: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(44, 206, 214, 0.18)',
  },
  when: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  headline: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    marginTop: 2,
  },
  otp: {
    alignItems: 'flex-end',
  },
  otpLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 10.5,
  },
  otpValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 19,
    letterSpacing: 2,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 7,
  },
  next: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  who: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  action: {
    fontFamily: fontFamilies.bold,
    fontSize: 12.5,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
  moreText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
});

export default HomeCollectionHomeCard;
