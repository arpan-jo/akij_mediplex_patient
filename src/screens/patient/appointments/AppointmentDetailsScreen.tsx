import React, { memo, useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  AppointmentDetail,
  AppointmentStatus,
  formatLongDate,
  fromISODate,
  getFileUrl,
  groupThousands,
  stripHonorific,
  to12Hour,
} from '@app/core';
import { CustomAvatar, CustomButton, CustomDialog, fontFamilies } from '@app/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import { AppointmentsStackParamList } from '../../../navigation/AppointmentsStackNavigator';
import { TAB_BAR_CLEARANCE } from '../../../navigation/tabBarLayout';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import DoctorReviewsPanel from '../findDoctors/reviews/DoctorReviewsPanel';
import RescheduleSheet from './RescheduleSheet';
import { useAppointmentDetailsViewModel } from './useAppointmentDetailsViewModel';
import {
  STATUS_LABEL_KEY,
  appointmentType,
  doctorDisplayName,
  isRemoteType,
  paymentBadge,
  statusTone,
} from './appointmentUi';

const money = (amount: number) => `৳${groupThousands(amount)}`;

// ─── Small pieces ──────────────────────────────────────────────────────────

const Card = memo<{ title?: string; icon?: string; children: React.ReactNode }>(function Card({
  title,
  icon,
  children,
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
      {title ? (
        <View style={styles.cardTitleRow}>
          {icon ? <Icon name={icon} size={16} color={theme.colors.onPrimaryContainer} /> : null}
          <Text style={[styles.cardTitle, { color: theme.colors.onSurface }]}>{title}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
});

/** A label on the left, its value on the right; hidden when there is no value. */
const Row = memo<{
  label: string;
  value?: string;
  strong?: boolean;
  last?: boolean;
  right?: React.ReactNode;
  onPress?: () => void;
}>(function Row({ label, value, strong, last, right, onPress }) {
  const theme = useTheme();
  if (!value && !right) return null;

  const valueText = (
    <Text
      style={[
        strong ? styles.rowValueStrong : styles.rowValue,
        { color: onPress ? theme.colors.onPrimaryContainer : theme.colors.onSurface },
      ]}
    >
      {value}
    </Text>
  );

  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.outlineVariant },
      ]}
    >
      <Text style={[styles.rowLabel, { color: theme.colors.onSurfaceVariant }]}>{label}</Text>
      <View style={styles.rowRight}>
        {value ? (onPress ? <Pressable onPress={onPress} hitSlop={6}>{valueText}</Pressable> : valueText) : null}
        {right}
      </View>
    </View>
  );
});

/**
 * One thing the patient can do to the visit: a tinted icon, what it does in a
 * line, and a chevron — a real row to tap, not a box to read. While its work
 * runs the chevron turns into a spinner and the row stops answering.
 */
const ActionRow = memo<{
  icon: string;
  title: string;
  hint: string;
  danger?: boolean;
  busy?: boolean;
  disabled?: boolean;
  divided?: boolean;
  onPress: () => void;
}>(function ActionRow({ icon, title, hint, danger, busy, disabled, divided, onPress }) {
  const theme = useTheme();
  const ink = danger ? theme.colors.error : theme.colors.onPrimaryContainer;
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.action,
        divided && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.outlineVariant },
        pressed && { backgroundColor: theme.colors.surfaceVariant },
        disabled && !busy && styles.actionDisabled,
      ]}
    >
      <View
        style={[
          styles.actionIcon,
          { backgroundColor: danger ? theme.colors.errorContainer : theme.colors.primaryContainer },
        ]}
      >
        <Icon name={icon} size={20} color={ink} />
      </View>
      <View style={styles.actionBody}>
        <Text style={[styles.actionTitle, { color: danger ? theme.colors.error : theme.colors.onSurface }]}>
          {title}
        </Text>
        <Text style={[styles.actionHint, { color: theme.colors.onSurfaceVariant }]}>{hint}</Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={ink} />
      ) : (
        <Icon name="chevron-right" size={22} color={theme.colors.onSurfaceVariant} />
      )}
    </Pressable>
  );
});

/** Pending → confirmed → completed; a cancelled or missed visit gets one banner instead. */
const StatusTimeline = memo<{ status: AppointmentStatus }>(function StatusTimeline({ status }) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (status === 'cancelled' || status === 'no_show') {
    const tone = statusTone(status, theme.dark);
    return (
      <View style={[styles.banner, { backgroundColor: tone.tint }]}>
        <Icon
          name={status === 'cancelled' ? 'close-circle-outline' : 'account-off-outline'}
          size={18}
          color={tone.color}
        />
        <Text style={[styles.bannerText, { color: tone.color }]}>
          {t(status === 'cancelled' ? 'appointmentDetails.bannerCancelled' : 'appointmentDetails.bannerAbsent')}
        </Text>
      </View>
    );
  }

  const steps: AppointmentStatus[] = ['pending', 'confirmed', 'completed'];
  const reached = steps.indexOf(status);

  return (
    <View style={styles.timeline}>
      {steps.map((step, index) => {
        const done = index <= reached;
        const color = done ? theme.colors.primary : theme.colors.outlineVariant;
        return (
          <React.Fragment key={step}>
            <View style={styles.step}>
              <View
                style={[
                  styles.stepDot,
                  { backgroundColor: done ? theme.colors.primary : theme.colors.surface, borderColor: color },
                ]}
              >
                {done ? <Icon name="check" size={12} color={theme.colors.onPrimary} /> : null}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  { color: done ? theme.colors.onSurface : theme.colors.onSurfaceVariant },
                ]}
              >
                {t(STATUS_LABEL_KEY[step])}
              </Text>
            </View>
            {index < steps.length - 1 ? (
              <View
                style={[
                  styles.stepLine,
                  { backgroundColor: index < reached ? theme.colors.primary : theme.colors.outlineVariant },
                ]}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
});

// ─── The screen ────────────────────────────────────────────────────────────

/** One appointment in full, as the portal's detail page shows it. */
export const AppointmentDetailsScreen = observer(() => {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<AppointmentsStackParamList, 'AppointmentDetails'>>();
  const insets = useSafeAreaInsets();
  // The rating's comment box sits low on the page: the page makes room above the keyboard.
  const keyboardHeight = useKeyboardHeight();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  const appointmentId = Number(route?.params?.appointmentId ?? 0);
  const viewModel = useAppointmentDetailsViewModel(appointmentId);
  const detail = viewModel.detail;

  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const months = useMemo(() => Array.from({ length: 12 }, (_, index) => t(`months.${index}`)), [t]);

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);

  const handleConfirmCancel = useCallback(() => {
    setIsConfirmingCancel(false);
    viewModel.cancel();
  }, [viewModel]);

  const containerStyle = [styles.container, { backgroundColor: theme.colors.background }];

  if (!detail) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={containerStyle}>
        <ScreenHeader title={t('appointmentDetails.title')} leading="back" />
        <View style={styles.state}>
          {viewModel.isLoading ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <>
              <View style={[styles.emptyIcon, { backgroundColor: theme.colors.errorContainer }]}>
                <Icon
                  name={viewModel.isNotFound ? 'calendar-question' : 'alert-circle-outline'}
                  size={24}
                  color={theme.colors.error}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
                {viewModel.isNotFound
                  ? t('appointmentDetails.notFound')
                  : viewModel.error || t('common.somethingWentWrong')}
              </Text>
              {viewModel.isNotFound ? (
                <Text style={[styles.emptyDesc, { color: theme.colors.onSurfaceVariant }]}>
                  {t('appointmentDetails.notFoundDesc')}
                </Text>
              ) : null}
              <CustomButton
                mode="outlined"
                onPress={viewModel.isNotFound ? goBack : viewModel.reload}
                style={styles.stateButton}
              >
                {viewModel.isNotFound ? t('appointmentDetails.goBack') : t('common.retry')}
              </CustomButton>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const status = detail.status;
  const tone = statusTone(status, theme.dark);
  const type = appointmentType(detail.type);
  const isRemote = isRemoteType(detail.type);
  const photoUri = getFileUrl(detail.doctorPhotoUrl);
  const date = formatLongDate(detail.date, months) || '—';
  const time = to12Hour(detail.time) || '—';
  const token = detail.token ? `#${detail.token}` : '—';
  // "Thursday" for a date the server sent as YYYY-MM-DD…; nothing for any other shape.
  const isoDay = String(detail.date ?? '').slice(0, 10);
  const weekday = /^\d{4}-\d{2}-\d{2}$/.test(isoDay) ? t(`dayNames.${fromISODate(isoDay).getDay()}`) : '';
  const payment = paymentBadge(detail.paymentStatus, theme.dark);
  const showDesignation =
    !!detail.doctorDesignation && detail.doctorDesignation !== detail.doctorSpecialty;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={containerStyle}>
      <ScreenHeader
        title={t('appointmentDetails.title')}
        leading="back"
        right={
          <View style={[styles.statusPill, { backgroundColor: tone.tint }]}>
            <View style={[styles.statusDot, { backgroundColor: tone.color }]} />
            <Text style={[styles.statusText, { color: tone.color }]}>{t(STATUS_LABEL_KEY[status])}</Text>
          </View>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: keyboardHeight ? keyboardHeight + 24 : insets.bottom + TAB_BAR_CLEARANCE },
        ]}
      >
        {/* ── The visit: who, when, where, and how far along ── */}
        <Card>
          <View style={styles.doctorRow}>
            <CustomAvatar
              type={photoUri ? 'image' : 'text'}
              value={photoUri || stripHonorific(detail.doctorName) || '?'}
              fallback={stripHonorific(detail.doctorName)}
              size={56}
            />
            <View style={styles.doctorInfo}>
              <Text numberOfLines={2} style={[styles.doctorName, { color: theme.colors.onSurface }]}>
                {doctorDisplayName(detail.doctorName) || t('appointments.doctor')}
              </Text>
              {detail.doctorSpecialty ? (
                <Text numberOfLines={1} style={[styles.doctorSpecialty, { color: theme.colors.onPrimaryContainer }]}>
                  {detail.doctorSpecialty}
                </Text>
              ) : null}
              {showDesignation ? (
                <Text numberOfLines={1} style={[styles.doctorDesignation, { color: theme.colors.onSurfaceVariant }]}>
                  {detail.doctorDesignation}
                </Text>
              ) : null}
              <View style={[styles.typeBadge, { backgroundColor: theme.colors.primaryContainer }]}>
                <Icon name={type.icon} size={12} color={theme.colors.onPrimaryContainer} />
                <Text style={[styles.typeText, { color: theme.colors.onPrimaryContainer }]}>{t(type.labelKey)}</Text>
              </View>
            </View>
          </View>

          {/* When: the date leads; the token sits apart, as on a ticket. Plain text — nothing here is tapped. */}
          <View style={[styles.when, { borderColor: theme.colors.outlineVariant }]}>
            <Icon name="calendar-blank-outline" size={22} color={theme.colors.onPrimaryContainer} />
            <View style={styles.whenBody}>
              <Text style={[styles.whenDate, { color: theme.colors.onSurface }]}>{date}</Text>
              <Text style={[styles.whenTime, { color: theme.colors.onSurfaceVariant }]}>
                {[weekday, time].filter(Boolean).join('  ·  ')}
              </Text>
            </View>
            <View style={[styles.tokenCol, { borderLeftColor: theme.colors.outlineVariant }]}>
              <Text style={[styles.overline, { color: theme.colors.onSurfaceVariant }]}>
                {t('appointments.token')}
              </Text>
              <Text style={[styles.tokenValue, { color: theme.colors.onSurface }]}>{token}</Text>
            </View>
          </View>

          {isRemote || detail.locationName ? (
            <View style={styles.place}>
              <Icon
                name={isRemote ? 'monitor-cellphone' : 'map-marker-outline'}
                size={20}
                color={theme.colors.onPrimaryContainer}
              />
              <View style={styles.placeBody}>
                <Text style={[styles.placeName, { color: theme.colors.onSurface }]}>
                  {isRemote ? t('appointments.remote') : detail.locationName}
                </Text>
                {!isRemote && detail.locationAddress ? (
                  <Text style={[styles.placeAddress, { color: theme.colors.onSurfaceVariant }]}>
                    {detail.locationAddress}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={[styles.statusBlock, { borderTopColor: theme.colors.outlineVariant }]}>
            <StatusTimeline status={status} />
          </View>
        </Card>

        {/* ── Payment: the only money facts, once ── */}
        <Card title={t('appointmentDetails.payment')} icon="receipt">
          <Row
            label={t('appointmentDetails.fee')}
            value={detail.fee > 0 ? money(detail.fee) : '—'}
            strong
            last={!(detail.paidAmount > 0) && !(detail.dueAmount > 0)}
            right={
              <View style={[styles.payBadge, { backgroundColor: payment.tone.tint }]}>
                <Text style={[styles.payText, { color: payment.tone.color }]}>{t(payment.labelKey)}</Text>
              </View>
            }
          />
          <Row
            label={t('appointmentDetails.paid')}
            value={detail.paidAmount > 0 ? money(detail.paidAmount) : ''}
            last={!(detail.dueAmount > 0)}
          />
          <Row label={t('appointmentDetails.due')} value={detail.dueAmount > 0 ? money(detail.dueAmount) : ''} last />
        </Card>

        <PatientCard detail={detail} />

        {detail?.reason ? (
          <Card title={t('appointmentDetails.reason')} icon="text-box-outline">
            <Text style={[styles.paragraph, { color: theme.colors.onSurface }]}>{detail.reason}</Text>
          </Card>
        ) : null}

        {detail?.doctorNotes ? (
          <Card title={t('appointmentDetails.doctorNotes')} icon="note-text-outline">
            <Text style={[styles.paragraph, { color: theme.colors.onSurface }]}>{detail.doctorNotes}</Text>
          </Card>
        ) : null}

        {/* Rate the doctor once the visit has happened, as on the portal. */}
        {status === 'completed' && detail?.doctorEmployeeId ? (
          <View style={styles.reviewBlock}>
            <DoctorReviewsPanel
              employeeId={detail.doctorEmployeeId}
              appointmentId={detail?.id || appointmentId}
              patientRegistrationId={detail?.patientRegistrationId}
              compact
            />
          </View>
        ) : null}

        {/* ── What can still be done: the same two actions, as rows in one card ── */}
        {viewModel.canCancel ? (
          <View style={[styles.card, styles.actionsCard, { backgroundColor: theme.colors.surface }]}>
            {viewModel.canReschedule ? (
              <ActionRow
                icon="calendar-clock"
                title={t('reschedule.button')}
                hint={t('reschedule.subtitle')}
                disabled={viewModel.isCancelling}
                onPress={() => setIsRescheduling(true)}
              />
            ) : null}
            <ActionRow
              icon="calendar-remove-outline"
              title={t('appointmentDetails.cancel')}
              hint={t('appointmentDetails.cancelNote')}
              danger
              busy={viewModel.isCancelling}
              divided={viewModel.canReschedule}
              onPress={() => setIsConfirmingCancel(true)}
            />
          </View>
        ) : null}
      </ScrollView>

      <RescheduleSheet
        visible={isRescheduling}
        detail={detail}
        onClose={() => setIsRescheduling(false)}
        onRescheduled={viewModel.applyRescheduled}
      />

      <CustomDialog
        visible={isConfirmingCancel}
        title={t('appointmentDetails.cancelTitle')}
        tone="danger"
        icon="calendar-remove-outline"
        message={t('appointmentDetails.cancelMessage')}
        confirmText={t('appointmentDetails.cancel')}
        cancelText={t('appointmentDetails.keep')}
        onConfirm={handleConfirmCancel}
        onDismiss={() => setIsConfirmingCancel(false)}
      />
    </SafeAreaView>
  );
});

/** Who the visit is for: the name leads, the rest is one line, the phone can be called. */
const PatientCard = memo<{ detail: AppointmentDetail }>(function PatientCard({ detail }) {
  const theme = useTheme();
  const { t } = useTranslation();

  const callPatient = useCallback(() => {
    if (detail?.patientPhone) Linking.openURL(`tel:${detail.patientPhone}`).catch(() => {});
  }, [detail?.patientPhone]);

  const gender = detail?.patientGender
    ? `${detail.patientGender.charAt(0).toUpperCase()}${detail.patientGender.slice(1)}`
    : '';
  const facts = [
    detail?.patientAge !== null && detail?.patientAge !== undefined
      ? t('appointmentDetails.ageValue', { count: detail.patientAge })
      : '',
    gender,
    detail?.patientBloodType ? `${t('appointmentDetails.bloodGroup')} ${detail.patientBloodType}` : '',
  ].filter(Boolean);

  if (!detail?.patientName && !detail?.patientCode && facts.length === 0 && !detail?.patientPhone) return null;

  return (
    <Card title={t('appointmentDetails.patientInformation')} icon="account-outline">
      {detail?.patientName ? (
        <Text style={[styles.patientName, { color: theme.colors.onSurface }]}>{detail.patientName}</Text>
      ) : null}
      {detail?.patientCode ? (
        <Text style={[styles.patientMeta, { color: theme.colors.onSurfaceVariant }]}>
          {`${t('appointmentDetails.patientCode')}  ${detail.patientCode}`}
        </Text>
      ) : null}
      {facts.length ? (
        <Text style={[styles.patientMeta, { color: theme.colors.onSurfaceVariant }]}>{facts.join('  ·  ')}</Text>
      ) : null}
      {detail?.patientPhone ? (
        <Pressable
          onPress={callPatient}
          accessibilityRole="button"
          accessibilityLabel={`${t('appointmentDetails.phone')} ${detail.patientPhone}`}
          style={[styles.phoneRow, { borderTopColor: theme.colors.outlineVariant }]}
        >
          <Icon name="phone-outline" size={18} color={theme.colors.onPrimaryContainer} />
          <Text style={[styles.phoneText, { color: theme.colors.onPrimaryContainer }]}>{detail.patientPhone}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  stateButton: {
    marginTop: 18,
    borderRadius: 12,
    minWidth: 150,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
  },
  card: {
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#0B1030',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  cardTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doctorInfo: {
    flex: 1,
    marginLeft: 14,
  },
  doctorName: {
    fontFamily: fontFamilies.bold,
    fontSize: 16.5,
  },
  doctorSpecialty: {
    fontFamily: fontFamilies.medium,
    fontSize: 12.5,
    marginTop: 2,
  },
  doctorDesignation: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 1,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 8,
  },
  typeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
  },
  when: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginTop: 14,
    paddingVertical: 12,
  },
  whenBody: {
    flex: 1,
  },
  whenDate: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
  },
  whenTime: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    marginTop: 2,
  },
  tokenCol: {
    alignItems: 'center',
    borderLeftWidth: 1,
    paddingLeft: 14,
    minWidth: 64,
  },
  overline: {
    fontFamily: fontFamilies.medium,
    fontSize: 10.5,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  tokenValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    marginTop: 1,
  },
  place: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 12,
  },
  placeBody: {
    flex: 1,
  },
  placeName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  placeAddress: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  statusBlock: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 4,
  },
  patientName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    marginTop: 2,
  },
  patientMeta: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    marginTop: 3,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 12,
    minHeight: 44,
  },
  phoneText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  rowLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  rowRight: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
  rowValueStrong: {
    flexShrink: 1,
    textAlign: 'right',
    fontFamily: fontFamilies.bold,
    fontSize: 15,
  },
  payBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  payText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 10.5,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
  },
  bannerText: {
    flex: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  timeline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  step: {
    alignItems: 'center',
    width: 74,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 11.5,
    marginTop: 6,
  },
  stepLine: {
    flex: 1,
    height: 2,
    marginTop: 11,
    marginHorizontal: -14,
  },
  paragraph: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  reviewBlock: {
    marginTop: 4,
    marginBottom: 12,
  },
  // The rows run edge to edge so their pressed tint fills the card.
  actionsCard: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actionDisabled: {
    opacity: 0.45,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBody: {
    flex: 1,
  },
  actionTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  actionHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
});

export default AppointmentDetailsScreen;