import React, { memo, useCallback, useEffect, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { LabTestItem, formatTaka } from '@app/core';
import { CustomBottomSheet, CustomSearchbar, cardOutline, fontFamilies } from '@app/ui';
import FilterPills, { FilterPill } from '../reports/FilterPills';
import RecordState from '../reports/RecordState';
import { forWhomLabel } from '../reports/forWhomLabel';
import { initialsOf } from './LabOrderCard';
import { WARN_TONE } from './SlotPicker';
import type { NewLabOrderViewModel } from './useNewLabOrder';

/**
 * The cap colour of a sample's tube, read off the name the lab gives the
 * container — the usual vacutainer colours, light and dark. A container the
 * app does not know gets no dot rather than a wrong one.
 */
const CONTAINER_DOTS: { match: RegExp; light: string; dark: string }[] = [
  { match: /edta|lavender|purple/i, light: '#7B3FB0', dark: '#C9A2F0' },
  { match: /fluoride|oxalate|grey|gray/i, light: '#8A8F91', dark: '#B9C0C2' },
  { match: /citrate|blue/i, light: '#2F6FD0', dark: '#8DB8FF' },
  { match: /heparin|green/i, light: '#2E8B57', dark: '#7FD9A6' },
  { match: /plain|serum|clot|sst|gel|gold|yellow/i, light: '#D9A400', dark: '#F2CB4F' },
  { match: /\bred\b/i, light: '#C62828', dark: '#FF8A80' },
];

const containerDot = (container: string | null | undefined, dark: boolean): string | null => {
  const text = String(container ?? '').trim();
  if (!text) return null;
  const tone = CONTAINER_DOTS.find(row => row.match.test(text));
  return tone ? (dark ? tone.dark : tone.light) : null;
};

interface TestRowProps {
  item: LabTestItem;
  picked: boolean;
  /** The rows sit in one card: the first rounds its top, the last its bottom. */
  first: boolean;
  last: boolean;
  onToggle: (item: LabTestItem) => void;
}

/**
 * One test on the hospital's list, as the portal lists it: picked or not, the
 * sample and tube, its price and the supplies it adds, the fasting and what to
 * do before. A hospital-only test reads so and cannot be picked.
 */
const TestRow = memo<TestRowProps>(function TestRow({ item, picked, first, last, onToggle }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const [warnInk, warnTint] = theme.dark ? WARN_TONE.dark : WARN_TONE.light;
  const branchOnly = item?.homeCollection === false;
  const sample =
    [item?.sampleType, item?.container].filter(Boolean).join(' · ') ||
    t(item?.kind === 'radiology' ? 'homeCollection.kindHint.imaging' : 'homeCollection.kindHint.pathology');
  const extras = (item?.instruments ?? []).reduce((sum, line) => sum + (line?.price ?? 0), 0);
  const meta = [
    sample,
    formatTaka(item?.price),
    !branchOnly && extras > 0 ? t('homeCollection.tubeExtra', { amount: formatTaka(extras) }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const dot = branchOnly ? null : containerDot(item?.container, theme.dark);
  const frame = [
    styles.row,
    { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.outlineVariant },
    first && styles.rowFirst,
    last ? styles.rowLast : styles.rowDivided,
  ];

  const body = (
    <View style={styles.flex}>
      <Text numberOfLines={2} style={[styles.testName, { color: branchOnly ? muted : theme.colors.onSurface }]}>
        {item?.itemName || '—'}
      </Text>
      <View style={styles.metaRow}>
        {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
        <Text style={[styles.testMeta, { color: muted }]}>{meta}</Text>
      </View>
      {!branchOnly && item?.fasting ? (
        <View style={[styles.tag, { backgroundColor: warnTint }]}>
          <Text style={[styles.tagText, { color: warnInk }]}>
            {t('homeCollection.fastingFor', { time: item?.fasting })}
          </Text>
        </View>
      ) : null}
      {!branchOnly && item?.patientInstruction ? (
        <Text style={[styles.testHint, { color: muted }]}>{item?.patientInstruction}</Text>
      ) : null}
    </View>
  );

  // Not a control at all: nothing on the row may look pressable.
  if (branchOnly) {
    return (
      <View
        style={frame}
        accessible
        accessibilityState={{ disabled: true }}
        accessibilityLabel={`${item?.itemName ?? ''}, ${meta}, ${t('homeCollection.hospitalOnly')}`}
      >
        {body}
        <Text style={[styles.branchNote, { color: muted }]}>{t('homeCollection.hospitalOnly')}</Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onToggle?.(item)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked }}
      style={({ pressed }) => [...frame, pressed && { backgroundColor: theme.colors.surfaceVariant }]}
    >
      {body}
      <View
        style={[
          styles.check,
          picked
            ? { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }
            : { borderColor: theme.colors.outline },
        ]}
      >
        <Icon
          name={picked ? 'check' : 'plus'}
          size={20}
          color={picked ? theme.colors.onPrimary : theme.colors.onPrimaryContainer}
        />
      </View>
    </Pressable>
  );
});

/**
 * Step 1 — whose tests (chosen here once; the switch only when the account has
 * more than one profile, as on the portal, and the way to add a family member),
 * then the hospital's tests, a page at a time as the list scrolls, searched by
 * name and narrowed by group, with the picked ones on top. While the search is
 * being typed, the patient and the groups step aside so the results have room
 * above the keyboard.
 */
export const BookingTestsStep = memo<{ viewModel: NewLabOrderViewModel; onAddFamily?: () => void }>(function BookingTestsStep({
  viewModel,
  onAddFamily,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onPrimaryContainer;
  const { isPicked, toggle, pickProfile } = viewModel;
  const [choosing, setChoosing] = useState(false);
  const [typing, setTyping] = useState(false);
  const patientName = viewModel?.activeProfile?.fullName ?? '';
  const pickedCount = viewModel?.picked?.length ?? 0;
  const canSwitch = (viewModel?.profiles?.length ?? 0) > 1;

  // Android's back closes the keyboard but leaves the box focused (no blur, so the patient and
  // the groups would stay hidden, and a tap on the box would not bring "typing" back): leave it too.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', () => Keyboard.dismiss());
    return () => subscription?.remove?.();
  }, []);

  // Groups only when there are two or more, as on the portal; "All tests" clears it.
  const groups: (string | null)[] = (viewModel?.categories?.length ?? 0) >= 2 ? [null, ...(viewModel?.categories ?? [])] : [];
  const groupPills: FilterPill[] = groups.map(group => ({
    key: group ?? '',
    label: group
      ? (group?.toLowerCase?.() ?? '').replace(/(^|\s)\S/g, letter => letter.toUpperCase())
      : t('homeCollection.allTests'),
  }));

  const count = viewModel?.catalogue?.length ?? 0;
  const renderTest = useCallback(
    ({ item, index }: { item: LabTestItem; index: number }) => (
      <TestRow
        item={item}
        picked={isPicked(item?.itemId ?? 0)}
        first={index === 0}
        last={index === count - 1}
        onToggle={toggle}
      />
    ),
    [isPicked, toggle, count],
  );

  const choose = useCallback(
    (registrationId: number) => {
      setChoosing(false);
      pickProfile?.(registrationId);
    },
    [pickProfile],
  );

  const addFamily = useCallback(() => {
    setChoosing(false);
    onAddFamily?.();
  }, [onAddFamily]);

  const filtered = !!(viewModel?.search ?? '').trim() || !!viewModel?.category;

  return (
    <>
      <FlatList
        data={viewModel?.catalogue ?? []}
        keyExtractor={(item, index) => `${item?.itemId}-${index}`}
        renderItem={renderTest}
        style={styles.flex}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReached={viewModel.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {/* Whose tests — switched (with more than one profile, as on the portal) or, with one, the way
                to add a family member. Out of the way while the search is typed. */}
            {typing || !patientName ? null : canSwitch ? (
              <Pressable
                onPress={() => setChoosing(true)}
                accessibilityRole="button"
                accessibilityLabel={`${t('reports.read.forWhom')}: ${patientName}. ${t('homeCollection.switchPatient')}`}
                style={({ pressed }) => [
                  styles.patient,
                  { backgroundColor: theme.colors.surface, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: theme.colors.secondary }]}>
                  <Text style={[styles.avatarText, { color: theme.colors.onSecondary }]}>
                    {initialsOf(patientName) || '?'}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.patientLabel, { color: muted }]}>{t('reports.read.forWhom')}</Text>
                  <Text numberOfLines={1} style={[styles.patientName, { color: theme.colors.onSurface }]}>
                    {patientName || '—'}
                  </Text>
                </View>
                <View style={[styles.switch, { borderColor: theme.colors.primary }]}>
                  <Text style={[styles.switchText, { color: theme.colors.onPrimaryContainer }]}>
                    {t('homeCollection.switchPatient')}
                  </Text>
                </View>
              </Pressable>
            ) : (
              // One profile: nothing to switch, so the card itself is no button — only the link is.
              <View style={[styles.patient, { backgroundColor: theme.colors.surface }]}>
                <View style={[styles.avatar, { backgroundColor: theme.colors.secondary }]}>
                  <Text style={[styles.avatarText, { color: theme.colors.onSecondary }]}>
                    {initialsOf(patientName) || '?'}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.patientLabel, { color: muted }]}>{t('reports.read.forWhom')}</Text>
                  <Text numberOfLines={1} style={[styles.patientName, { color: theme.colors.onSurface }]}>
                    {patientName}
                  </Text>
                </View>
                {onAddFamily ? (
                  <Pressable
                    onPress={addFamily}
                    accessibilityRole="button"
                    accessibilityLabel={t('patientProfile.addFamilyMember')}
                    hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                    style={({ pressed }) => [styles.addFamily, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Icon name="plus" size={16} color={ink} />
                    <Text style={[styles.addFamilyText, { color: ink }]}>{t('homeCollection.familyMember')}</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
            <CustomSearchbar
              value={viewModel?.search ?? ''}
              onChangeText={text => viewModel.setSearch(text ?? '')}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              placeholder={t('homeCollection.searchTests')}
              style={[styles.search, { borderColor: theme.colors.outline }]}
            />
            {groupPills.length && !typing ? (
              <View style={styles.pills}>
                <FilterPills
                  items={groupPills}
                  selected={viewModel?.category ?? ''}
                  onSelect={key => viewModel.setCategory(key || null)}
                />
              </View>
            ) : null}
            {/* What is picked, whatever the search shows — each one taken off with a tap. */}
            {pickedCount > 0 ? (
              <View style={styles.chips}>
                {(viewModel?.picked ?? []).map(item => (
                  <Pressable
                    key={item?.itemId}
                    onPress={() => viewModel.toggle(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('homeCollection.remove')} ${item?.itemName ?? ''}`}
                    hitSlop={{ top: 8, bottom: 8 }}
                    style={({ pressed }) => [
                      styles.chip,
                      { backgroundColor: theme.colors.primaryContainer, opacity: pressed ? 0.85 : 1 },
                    ]}
                  >
                    <Text numberOfLines={1} style={[styles.chipText, { color: theme.colors.onPrimaryContainer }]}>
                      {item?.itemName}
                    </Text>
                    <Icon name="close" size={14} color={theme.colors.onPrimaryContainer} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        }
        ListFooterComponent={
          viewModel?.isLoadingMore ? (
            <View style={styles.more}>
              <ActivityIndicator size="small" color={theme.colors.onPrimaryContainer} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          viewModel?.profilesError !== null && viewModel?.profilesError !== undefined ? (
            <RecordState
              isError
              title={viewModel?.profilesError || t('homeCollection.profilesFailed')}
              actionLabel={t('common.retry')}
              onAction={viewModel.retryProfiles}
            />
          ) : viewModel?.hasNoProfile ? (
            <RecordState icon="account-alert-outline" title={t('homeCollection.noProfile')} />
          ) : viewModel?.isCatalogueLoading || (!viewModel?.activeReg && !(viewModel?.profiles?.length ?? 0)) ? (
            <RecordState loading />
          ) : viewModel?.catalogueError !== null ? (
            <RecordState
              isError
              title={viewModel?.catalogueError || t('homeCollection.testsFailed')}
              actionLabel={t('common.retry')}
              onAction={viewModel.retryCatalogue}
            />
          ) : (
            <RecordState
              icon="magnify"
              title={t('homeCollection.noTestsMatch')}
              actionLabel={filtered ? t('homeCollection.showAllTests') : undefined}
              onAction={
                filtered
                  ? () => {
                      viewModel.setSearch('');
                      viewModel.setCategory(null);
                    }
                  : undefined
              }
            />
          )
        }
      />

      {/* ── Whose tests: another profile starts the tests, area and time afresh ── */}
      <CustomBottomSheet visible={choosing} onClose={() => setChoosing(false)}>
        <Text style={[styles.sheetTitle, { color: theme.colors.onSurface }]}>{t('reports.read.forWhom')}</Text>
        {pickedCount > 0 ? (
          <Text style={[styles.sheetHint, { color: muted }]}>{t('homeCollection.switchClears')}</Text>
        ) : null}
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
          {(viewModel?.profiles ?? []).map((profile, index) => {
            const active = profile?.registrationId === viewModel?.activeReg;
            return (
              <Pressable
                key={profile?.registrationId ?? index}
                onPress={() => choose(profile?.registrationId ?? 0)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={({ pressed }) => [
                  styles.sheetRow,
                  index > 0 && [styles.sheetRowDivided, { borderTopColor: theme.colors.outlineVariant }],
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: theme.colors.secondary }]}>
                  <Text style={[styles.avatarText, { color: theme.colors.onSecondary }]}>
                    {initialsOf(profile?.fullName) || '?'}
                  </Text>
                </View>
                <Text
                  numberOfLines={2}
                  style={[styles.flex, styles.sheetName, active && styles.bold, { color: theme.colors.onSurface }]}
                >
                  {forWhomLabel(profile, t)}
                </Text>
                <Icon
                  name={active ? 'radiobox-marked' : 'radiobox-blank'}
                  size={22}
                  color={active ? theme.colors.onPrimaryContainer : theme.colors.outline}
                />
              </Pressable>
            );
          })}
        </ScrollView>
        {/* Someone not on the list yet: added on My Profile; back here, the list is read again. */}
        {onAddFamily ? (
          <Pressable
            onPress={addFamily}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.sheetRow,
              styles.sheetRowDivided,
              { borderTopColor: theme.colors.outlineVariant, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: theme.colors.primaryContainer }]}>
              <Icon name="account-plus-outline" size={18} color={ink} />
            </View>
            <Text style={[styles.flex, styles.sheetName, { color: ink }]}>{t('patientProfile.addFamilyMember')}</Text>
            <Icon name="chevron-right" size={20} color={ink} />
          </Pressable>
        ) : null}
      </CustomBottomSheet>
    </>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  bold: {
    fontFamily: fontFamilies.bold,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  listHeader: {
    gap: 12,
    marginBottom: 12,
  },
  patient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    ...cardOutline,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamilies.bold,
    fontSize: 12.5,
  },
  patientLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  patientName: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    marginTop: 1,
  },
  switch: {
    minHeight: 34,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 17,
    paddingHorizontal: 12,
  },
  switchText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  addFamily: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  addFamilyText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  search: {
    marginVertical: 0,
    height: 48,
    borderRadius: 12,
  },
  // FilterPills pads its own 16; stepping over the list's gutter, the pills neither double it nor clip at it.
  pills: {
    marginHorizontal: -16,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    borderRadius: 999,
    paddingLeft: 11,
    paddingRight: 8,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    flexShrink: 1,
  },
  // One card for the whole list: every row carries its side edges, the ends their rounding.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    borderLeftWidth: cardOutline.borderWidth,
    borderRightWidth: cardOutline.borderWidth,
    borderLeftColor: cardOutline.borderColor,
    borderRightColor: cardOutline.borderColor,
    borderTopColor: cardOutline.borderColor,
  },
  rowFirst: {
    borderTopWidth: cardOutline.borderWidth,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  rowLast: {
    borderBottomWidth: cardOutline.borderWidth,
    borderBottomColor: cardOutline.borderColor,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  rowDivided: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  testName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 3,
  },
  // Centred on the meta line's first row.
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 4.5,
  },
  testMeta: {
    flexShrink: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 5,
  },
  tagText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11.5,
  },
  testHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  check: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchNote: {
    maxWidth: 88,
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'right',
    paddingRight: 4,
  },
  more: {
    paddingVertical: 14,
  },
  sheetTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 17,
  },
  sheetHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  sheetList: {
    maxHeight: 360,
    marginTop: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
  },
  sheetRowDivided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
});

export default BookingTestsStep;
