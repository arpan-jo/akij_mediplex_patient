import React, { memo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { formatTaka } from '@app/core';
import { cardOutline, CustomButton, CustomInput, fontFamilies } from '@app/ui';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { DONE } from './LabOrderCard';
import { visitDay } from './labOrderUi';
import type { BookingStep, NewLabOrderViewModel } from './useNewLabOrder';

interface VisitRowProps {
  icon: string;
  title: string;
  /** A quieter second line. */
  detail?: string;
  /** The way back to the step that set it; left out, the row is only read. */
  onChange?: () => void;
  divided?: boolean;
  strong?: boolean;
}

/** One fact of the visit beside its icon, with the way back to fix it. */
const VisitRow = ({ icon, title, detail, onChange, divided, strong }: VisitRowProps) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const ink = theme.colors.onPrimaryContainer;
  return (
    <View style={[styles.visitRow, divided && [styles.divided, { borderTopColor: theme.colors.outlineVariant }]]}>
      <Icon name={icon} size={20} color={ink} />
      <View style={styles.flex}>
        <Text style={[styles.visitTitle, strong && styles.strong, { color: theme.colors.onSurface }]}>{title || '—'}</Text>
        {detail ? <Text style={[styles.visitDetail, { color: theme.colors.onSurfaceVariant }]}>{detail}</Text> : null}
      </View>
      {onChange ? (
        <Pressable
          onPress={onChange}
          accessibilityRole="button"
          accessibilityLabel={`${t('homeCollection.change')}: ${title}`}
          hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
          style={({ pressed }) => [styles.change, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.changeText, { color: ink }]}>{t('homeCollection.change')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

/** One price line. */
const PriceLine = ({ label, value, tone }: { label: string; value: string; tone?: string }) => {
  const theme = useTheme();
  const color = tone ?? theme.colors.onSurface;
  return (
    <View style={styles.priceLine}>
      <Text style={[styles.priceLabel, { color }]}>{label}</Text>
      <Text style={[styles.priceValue, { color }]}>{value}</Text>
    </View>
  );
};

/**
 * Step 4 — the review, as the portal's "Review & pay": who, when and where,
 * each with the way back to its step; every line with the charge; an optional
 * coupon checked against the tests (only a preview — the hospital confirms it
 * on the bill); cash to the collector, the only way to pay for now; and a note
 * for the collector, opened when wanted.
 */
export const BookingReviewStep = memo<{ viewModel: NewLabOrderViewModel; onEdit: (step: BookingStep) => void }>(
  function BookingReviewStep({ viewModel, onEdit }) {
    const theme = useTheme();
    const { t } = useTranslation();
    const months = useMonthNames();
    const muted = theme.colors.onSurfaceVariant;
    const ink = theme.colors.onPrimaryContainer;
    const [doneInk] = theme.dark ? DONE.dark : DONE.light;
    const [isNoteOpen, setIsNoteOpen] = useState(() => !!viewModel?.note);
    const totals = viewModel?.totals;
    const result = viewModel?.couponResult ?? null;
    const zoneName = viewModel?.zone?.zoneName ?? '';
    const tubes = totals?.lines?.length ?? 0;
    const when = [visitDay(viewModel?.date, months, t), viewModel?.whenLabel].filter(Boolean).join(' · ');
    const where = [
      viewModel?.landmark,
      zoneName,
      viewModel?.addressLabel ? t(`homeCollection.addressLabel.${viewModel?.addressLabel}`) : '',
      viewModel?.phone,
    ]
      .filter(Boolean)
      .join(' · ');
    const canApply = !!viewModel?.coupon && (viewModel?.picked?.length ?? 0) > 0 && !viewModel?.isCheckingCoupon;
    const couponNote =
      result && !result?.ok
        ? result?.error || t('common.somethingWentWrong')
        : result?.ok
          ? t('homeCollection.couponConfirmed')
          : viewModel?.couponFailed
            ? viewModel?.couponFailMessage || t('homeCollection.couponUnchecked')
            : t('homeCollection.couponPreviewNote');

    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Who, when, where ── */}
        <View style={[styles.card, styles.visit, { backgroundColor: theme.colors.surface }]}>
          <VisitRow icon="account-outline" title={viewModel?.activeProfile?.fullName ?? ''} strong />
          <VisitRow icon="calendar-blank-outline" title={when} onChange={() => onEdit?.(3)} divided />
          <VisitRow
            icon="map-marker-outline"
            title={viewModel?.address ?? ''}
            detail={where}
            onChange={() => onEdit?.(2)}
            divided
          />
        </View>

        {/* ── What it comes to, and a coupon ── */}
        <View style={[styles.card, styles.bill, { backgroundColor: theme.colors.surface }]}>
          {(viewModel?.picked ?? []).map(item => (
            <PriceLine key={`t-${item?.itemId}`} label={item?.itemName ?? ''} value={formatTaka(item?.price)} />
          ))}
          {tubes > 0 ? (
            <PriceLine
              label={t('homeCollection.tubesLine', { count: tubes })}
              value={formatTaka(totals?.instruments)}
              tone={muted}
            />
          ) : null}
          <PriceLine
            label={zoneName ? `${t('homeCollection.charge')} (${zoneName})` : t('homeCollection.charge')}
            value={(viewModel?.fee ?? 0) > 0 ? formatTaka(viewModel?.fee) : t('homeCollection.free')}
            tone={muted}
          />
          {(viewModel?.discount ?? 0) > 0 ? (
            <PriceLine
              label={`${t('homeCollection.coupon')} ${viewModel?.coupon ?? ''}`}
              value={`− ${formatTaka(viewModel?.discount)}`}
              tone={doneInk}
            />
          ) : null}

          <View style={[styles.couponRow, { borderTopColor: theme.colors.outlineVariant }]}>
            <CustomInput
              label={t('homeCollection.couponPlaceholder')}
              value={viewModel?.coupon ?? ''}
              onChangeText={viewModel.setCoupon}
              compact
              style={styles.flex}
            />
            <CustomButton
              mode="outlined"
              icon={result?.ok ? 'check' : undefined}
              onPress={viewModel.checkCoupon}
              loading={viewModel?.isCheckingCoupon}
              disabled={!canApply}
              style={[styles.apply, canApply && { borderColor: theme.colors.primary }]}
            >
              {result?.ok ? t('homeCollection.couponApplied') : t('homeCollection.couponApply')}
            </CustomButton>
          </View>
          <Text style={[styles.couponNote, { color: result && !result?.ok ? theme.colors.error : muted }]}>{couponNote}</Text>
        </View>

        {/* ── How to pay: cash at the door, for now the only way ── */}
        <View style={[styles.card, styles.pay, { backgroundColor: theme.colors.surface }]}>
          <View style={styles.payHead}>
            <Icon name="cash" size={20} color={ink} />
            <Text style={[styles.payTitle, { color: theme.colors.onSurface }]}>{t('homeCollection.cashAtDoor')}</Text>
          </View>
          <Text style={[styles.payHint, { color: muted }]}>
            {`${t('homeCollection.cashHint')} ${t('homeCollection.paymentSoon')}`}
          </Text>
        </View>

        {/* ── A note for the collector, only when wanted ── */}
        {isNoteOpen ? (
          <CustomInput
            label={`${t('homeCollection.noteForCollector')} (${t('homeCollection.optional')})`}
            value={viewModel?.note ?? ''}
            onChangeText={viewModel.setNote}
            placeholder={t('homeCollection.notePlaceholder')}
            leftIcon="note-text-outline"
            multiline
            numberOfLines={2}
            autoFocus={!viewModel?.note}
            compact
          />
        ) : (
          <Pressable
            onPress={() => setIsNoteOpen(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.addNote, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="plus" size={16} color={ink} />
            <Text style={[styles.addNoteText, { color: ink }]}>
              {t('homeCollection.noteForCollector')}
              <Text style={[styles.addNoteOptional, { color: muted }]}>{` (${t('homeCollection.optional')})`}</Text>
            </Text>
          </Pressable>
        )}
      </ScrollView>
    );
  },
);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  strong: {
    fontFamily: fontFamilies.semibold,
  },
  form: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
  },
  card: {
    borderRadius: 18,
    ...cardOutline,
  },
  visit: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  visitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  visitTitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
  },
  visitDetail: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 1,
  },
  change: {
    paddingVertical: 8,
  },
  changeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  bill: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  priceLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  priceLabel: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
  },
  priceValue: {
    fontFamily: fontFamilies.medium,
    fontSize: 13.5,
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  // Level with the field's outline, which starts under the label riding on it.
  apply: {
    borderRadius: 10,
    marginTop: 6,
    marginBottom: 0,
  },
  couponNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  pay: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  payHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  payTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  payHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
    paddingLeft: 30,
  },
  addNote: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  addNoteText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
  addNoteOptional: {
    fontFamily: fontFamilies.regular,
  },
});

export default BookingReviewStep;
