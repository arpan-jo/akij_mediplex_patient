import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { MembershipBill, formatTaka } from '@app/core';
import { CustomButton, CustomInput, cardOutline, fontFamilies } from '@app/ui';
import ScreenHeader from '../../../components/ScreenHeader';
import { useFocusedStatusBar } from '../../../hooks/useFocusedStatusBar';
import { useMonthNames } from '../../../hooks/useMonthNames';
import RecordState from '../reports/RecordState';
import { formatRecordDate } from '../reports/reportsUi';
import { MembershipViewModel, useMembership } from './useMembership';

/** The member's card: who, their patient code, and the points so far. */
const MemberCard = ({ viewModel }: { viewModel: MembershipViewModel }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = { color: theme.colors.onPrimary };
  const patient = viewModel.selected;
  return (
    <View style={[styles.memberCard, { backgroundColor: theme.colors.primary }]}>
      <View style={styles.memberTop}>
        <Icon name="card-account-details-star-outline" size={22} color={theme.colors.onPrimary} />
        <Text style={[styles.memberBrand, ink]}>{t('membership.cardTitle')}</Text>
        <View style={[styles.activePill, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.activeText, { color: theme.colors.onPrimaryContainer }]}>{t('membership.active')}</Text>
        </View>
      </View>
      <Text numberOfLines={2} style={[styles.memberName, ink]}>
        {patient?.patientName || patient?.patientCode}
      </Text>
      {patient?.patientCode ? (
        <Text style={[styles.memberCode, ink]}>{t('patientProfile.codeLabel', { code: patient?.patientCode })}</Text>
      ) : null}
      <View style={[styles.pointsBox, { backgroundColor: theme.colors.surface }]}>
        <Icon name="gift-outline" size={26} color={theme.colors.onPrimaryContainer} />
        <View style={styles.flex}>
          <Text style={[styles.pointsLabel, { color: theme.colors.onSurfaceVariant }]}>{t('membership.points')}</Text>
          <Text style={[styles.pointsValue, { color: theme.colors.onSurface }]}>{patient?.points ?? 0}</Text>
        </View>
      </View>
      <Text style={[styles.rule, ink]}>{t('membership.pointsRule')}</Text>
    </View>
  );
};

/** One bill and the points it gave; a cancelled one shows as such. */
const BillRow = ({ bill, months }: { bill: MembershipBill; months: string[] }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.billRow, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.flex}>
        <Text style={[styles.billCode, { color: theme.colors.onSurface }]}>{bill?.billCode}</Text>
        <Text style={[styles.billMeta, { color: theme.colors.onSurfaceVariant }]}>
          {[formatRecordDate(bill?.billDate, months), formatTaka(bill?.billAmount)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {bill?.isActive ? (
        <Text style={[styles.billPoints, { color: theme.colors.onPrimaryContainer }]}>
          {t('membership.plusPoints', { count: bill?.points ?? 0 })}
        </Text>
      ) : (
        <Text style={[styles.billCancelled, { color: theme.colors.error }]}>{t('membership.cancelled')}</Text>
      )}
    </View>
  );
};

/** For someone who is not a member: the form to join, filled from their profile. */
const JoinCard = ({ viewModel }: { viewModel: MembershipViewModel }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={[styles.joinCard, { backgroundColor: theme.colors.surface }]}>
      <View style={[styles.joinIcon, { backgroundColor: theme.colors.primaryContainer }]}>
        <Icon name="card-account-details-star-outline" size={28} color={theme.colors.onPrimaryContainer} />
      </View>
      <Text style={[styles.joinTitle, { color: theme.colors.onSurface }]}>{t('membership.joinTitle')}</Text>
      <Text style={[styles.joinHint, { color: theme.colors.onSurfaceVariant }]}>{t('membership.joinHint')}</Text>
      {viewModel.isSent ? (
        <Text style={[styles.sent, { color: theme.colors.onPrimaryContainer, backgroundColor: theme.colors.primaryContainer }]}>
          {t('membership.sentHint')}
        </Text>
      ) : (
        <>
          <CustomInput
            label={t('membership.name')}
            value={viewModel.name}
            onChangeText={viewModel.setName}
            error={viewModel.formErrors?.name}
          />
          <CustomInput
            label={t('membership.mobile')}
            value={viewModel.mobile}
            onChangeText={viewModel.setMobile}
            keyboardType="phone-pad"
            error={viewModel.formErrors?.mobile}
          />
          <Text style={[styles.confirm, { color: theme.colors.onSurfaceVariant }]}>{t('membership.confirmHint')}</Text>
          <CustomButton
            mode="contained"
            icon="card-account-details-star-outline"
            onPress={viewModel.join}
            loading={viewModel.isSending}
            disabled={viewModel.isSending}
          >
            {t('membership.join')}
          </CustomButton>
        </>
      )}
    </View>
  );
};

/** Membership of the signed-in person — their reward points and the bills that gave them, or the form to become one. */
export const MembershipScreen = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const months = useMonthNames();
  const viewModel = useMembership();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');

  const body = viewModel.isLoading ? (
    <RecordState loading />
  ) : viewModel.isUnavailable ? (
    <RecordState icon="card-account-details-star-outline" title={t('membership.unavailable')} />
  ) : viewModel.error !== null ? (
    <RecordState
      isError
      title={t('membership.loadFailed')}
      hint={viewModel.error || t('reports.recordsLoadFailedHint')}
      actionLabel={t('reports.tryAgain')}
      onAction={viewModel.retry}
    />
  ) : !viewModel.selected ? (
    <RecordState icon="account-question-outline" title={t('membership.noPatient')} hint={t('membership.noPatientHint')} />
  ) : viewModel.isMember ? (
    <>
      <MemberCard viewModel={viewModel} />
      <Text style={[styles.heading, { color: theme.colors.onSurface }]}>{t('membership.history')}</Text>
      {viewModel.isHistoryLoading ? (
        <RecordState loading />
      ) : viewModel.historyError ? (
        <RecordState
          isError
          title={t('membership.historyFailed')}
          actionLabel={t('reports.tryAgain')}
          onAction={viewModel.retryHistory}
        />
      ) : viewModel.history?.length ? (
        viewModel.history.map((bill, index) => (
          <BillRow key={`${bill?.billId ?? 'b'}-${index}`} bill={bill} months={months} />
        ))
      ) : (
        <Text style={[styles.emptyHistory, { color: theme.colors.onSurfaceVariant }]}>{t('membership.historyEmpty')}</Text>
      )}
    </>
  ) : (
    <JoinCard viewModel={viewModel} />
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader title={t('membership.title')} leading="back" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={viewModel.isRefreshing}
            onRefresh={viewModel.refresh}
            colors={[theme.colors.onPrimaryContainer]}
            tintColor={theme.colors.onPrimaryContainer}
            progressBackgroundColor={theme.colors.surface}
          />
        }
      >
        {body}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    flexGrow: 1,
  },
  memberCard: {
    borderRadius: 22,
    padding: 18,
    gap: 6,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  memberBrand: {
    flex: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  activePill: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  activeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
  },
  memberName: {
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  memberCode: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
  pointsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  pointsLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
  pointsValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 26,
  },
  rule: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 4,
  },
  heading: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
    marginTop: 8,
  },
  billRow: {
    ...cardOutline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  billCode: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  billMeta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  billPoints: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  billCancelled: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
  emptyHistory: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 16,
  },
  joinCard: {
    ...cardOutline,
    borderRadius: 22,
    padding: 18,
    gap: 6,
  },
  joinIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    marginTop: 6,
  },
  joinHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 6,
  },
  confirm: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginVertical: 6,
  },
  sent: {
    fontFamily: fontFamilies.medium,
    fontSize: 13.5,
    lineHeight: 20,
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
  },
});

export default MembershipScreen;
