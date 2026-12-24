import React, { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { HomeCollectionZone, formatTaka } from '@app/core';
import { cardOutline, CustomInput, fontFamilies } from '@app/ui';
import { ADDRESS_LABELS, zoneCharge } from './labOrderUi';
import { WARN_TONE } from './SlotPicker';
import type { NewLabOrderViewModel } from './useNewLabOrder';

interface ZoneTileProps {
  zone: HomeCollectionZone;
  active: boolean;
  testsTotal: number;
  onPick: (zoneId: number) => void;
}

/**
 * One area: its name and what the visit costs there — the charge, free once
 * the tests reach its "free above", or "coming soon" (shown, not picked).
 */
const ZoneTile = ({ zone, active, testsTotal, onPick }: ZoneTileProps) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const open = zone?.status === 'active';
  const charge = zoneCharge(zone, testsTotal);
  const freeAbove = zone?.freeAbove ?? 0;
  const price = !open
    ? t('homeCollection.comingSoon')
    : charge > 0
      ? t('homeCollection.chargeShort', { amount: formatTaka(charge) })
      : t('homeCollection.free');
  const freeNote = open && charge > 0 && freeAbove > 0 ? t('homeCollection.freeAbove', { amount: formatTaka(freeAbove) }) : '';

  return (
    <Pressable
      disabled={!open}
      onPress={() => onPick?.(zone?.zoneId ?? 0)}
      accessibilityRole="radio"
      accessibilityState={{ checked: active, disabled: !open }}
      style={({ pressed }) => [
        styles.zone,
        open
          ? {
              backgroundColor: theme.colors.surface,
              borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
              opacity: pressed ? 0.85 : 1,
            }
          : [styles.zoneClosed, { backgroundColor: theme.colors.background, borderColor: theme.colors.outlineVariant }],
        active && styles.zoneActive,
      ]}
    >
      <Text
        numberOfLines={2}
        style={[styles.zoneName, active && styles.bold, { color: open ? theme.colors.onSurface : muted }]}
      >
        {zone?.zoneName || '—'}
      </Text>
      <Text style={[styles.zoneNote, active && styles.strong, { color: active ? theme.colors.onPrimaryContainer : muted }]}>
        {price}
      </Text>
      {freeNote ? <Text style={[styles.zoneNote, { color: muted }]}>{freeNote}</Text> : null}
    </Pressable>
  );
};

/**
 * Step 2 — where the collector comes, as the portal's address screen asks:
 * "Use my location" (it picks the area and fills the address), the area (where the hospital has areas; one not open yet is shown, not
 * picked), the house and road, a landmark, the kind of place, and the mobile
 * number the collector calls — required, and a Bangladesh mobile.
 */
export const BookingAddressStep = memo<{ viewModel: NewLabOrderViewModel }>(function BookingAddressStep({ viewModel }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onPrimaryContainer;
  const zone = viewModel?.zone ?? null;
  const phone = viewModel?.phone ?? '';
  const [warnInk, warnTint] = theme.dark ? WARN_TONE.dark : WARN_TONE.light;
  const locating = !!viewModel?.isLocating;
  const pinned = !!viewModel?.coords;
  const testsTotal = viewModel?.totals?.tests ?? 0;
  const phoneHint = viewModel?.phoneOk
    ? ''
    : phone
      ? t('homeCollection.phoneInvalid')
      : t('homeCollection.phoneNeeded');
  // Two to a row, each pair as tall as its taller tile.
  const zones = viewModel?.zones ?? [];
  const zoneRows = Array.from({ length: Math.ceil(zones.length / 2) }, (_, index) => zones.slice(index * 2, index * 2 + 2));
  // The last home visit's address — offered while the box is empty, once the areas are known
  // (its area is picked with it).
  const last = viewModel?.lastAddress ?? null;
  const showLast = !!last && !viewModel?.address?.trim() && !viewModel?.isSetupLoading;
  const lastLabel = ADDRESS_LABELS.find(label => label === last?.addressLabel);
  const lastMeta = [last?.zoneName, lastLabel ? t(`homeCollection.addressLabel.${lastLabel}`) : ''].filter(Boolean).join(' · ');

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* ── Same as last time: one tap fills the address and its area ── */}
      {showLast ? (
        <Pressable
          onPress={viewModel.fillLastAddress}
          accessibilityRole="button"
          accessibilityHint={t('homeCollection.lastAddressHint')}
          style={({ pressed }) => [
            styles.last,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <View style={[styles.lastIcon, { backgroundColor: theme.colors.primaryContainer }]}>
            <Icon name="history" size={20} color={ink} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.lastTitle, { color: ink }]}>{t('homeCollection.lastAddress')}</Text>
            <Text numberOfLines={2} style={[styles.lastText, { color: theme.colors.onSurface }]}>
              {last?.address ?? ''}
            </Text>
            {lastMeta ? (
              <Text numberOfLines={1} style={[styles.lastMeta, { color: muted }]}>
                {lastMeta}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron-right" size={22} color={muted} />
        </Pressable>
      ) : null}

      {/* ── The pin: the area and the address from the phone's position ── */}
      <Pressable
        onPress={viewModel.locate}
        disabled={locating}
        accessibilityRole="button"
        accessibilityState={{ busy: locating }}
        style={({ pressed }) => [
          styles.locate,
          { borderColor: theme.colors.primary, backgroundColor: theme.colors.primaryContainer, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        {locating ? (
          <ActivityIndicator size={20} color={ink} />
        ) : (
          <Icon name={pinned ? 'crosshairs-gps' : 'crosshairs'} size={22} color={ink} />
        )}
        <View style={styles.flex}>
          <Text style={[styles.locateTitle, { color: ink }]}>
            {locating
              ? t('homeCollection.location.finding')
              : pinned
                ? t('homeCollection.location.pinnedTitle')
                : t('homeCollection.location.use')}
          </Text>
          {locating ? null : (
            <Text style={[styles.locateHint, { color: theme.colors.onSurface }]}>
              {pinned ? t('homeCollection.location.pinnedHint') : t('homeCollection.location.fillHint')}
            </Text>
          )}
        </View>
      </Pressable>
      {viewModel?.locationNote ? (
        <View style={[styles.note, { backgroundColor: warnTint }]}>
          <Icon name="map-marker-alert-outline" size={16} color={warnInk} />
          <Text style={[styles.noteText, { color: warnInk }]}>{t(viewModel.locationNote)}</Text>
        </View>
      ) : null}

      {viewModel?.isSetupLoading ? (
        <View style={styles.setupRow}>
          <ActivityIndicator size={16} color={ink} />
          <Text style={[styles.setupText, { color: muted }]}>{t('homeCollection.areasLoading')}</Text>
        </View>
      ) : viewModel?.setupError !== null && viewModel?.setupError !== undefined ? (
        <View style={[styles.note, { backgroundColor: warnTint }]}>
          <Icon name="map-marker-alert-outline" size={16} color={warnInk} />
          <Text style={[styles.noteText, { color: warnInk }]}>{viewModel?.setupError || t('homeCollection.areasFailed')}</Text>
          <Pressable onPress={viewModel?.retrySetup} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.retryText, { color: ink }]}>{t('reports.tryAgain')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* ── The area, where the hospital has areas — its charge on each ── */}
      {viewModel?.hasZones ? (
        <View style={styles.block}>
          <Text accessibilityRole="header" style={[styles.sectionLabel, { color: muted }]}>
            {t('homeCollection.yourArea')}
          </Text>
          <View style={styles.zones} accessibilityRole="radiogroup">
            {zoneRows.map((pair, index) => (
              <View key={pair?.[0]?.zoneId ?? index} style={styles.zoneRow}>
                {(pair ?? []).map(row => (
                  <ZoneTile
                    key={row?.zoneId}
                    zone={row}
                    active={row?.status === 'active' && row?.zoneId === zone?.zoneId}
                    testsTotal={testsTotal}
                    onPick={viewModel.pickZone}
                  />
                ))}
                {(pair?.length ?? 0) < 2 ? <View style={styles.zoneGap} /> : null}
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* ── Where exactly, and who to call ── */}
      <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
        <CustomInput
          label={t('homeCollection.houseRoad')}
          value={viewModel?.address ?? ''}
          onChangeText={viewModel.setAddress}
          placeholder={t('homeCollection.addressPlaceholder')}
          leftIcon="home-outline"
          multiline
          numberOfLines={2}
          compact
        />
        <CustomInput
          label={`${t('homeCollection.landmark')} · ${t('homeCollection.optional')}`}
          value={viewModel?.landmark ?? ''}
          onChangeText={viewModel.setLandmark}
          placeholder={t('homeCollection.landmarkPlaceholder')}
          leftIcon="map-marker-radius-outline"
          compact
        />

        <View style={styles.block}>
          <Text style={[styles.fieldLabel, { color: theme.colors.onSurface }]}>{t('homeCollection.addressType')}</Text>
          <View style={styles.labels} accessibilityRole="radiogroup">
            {ADDRESS_LABELS.map(label => {
              const active = viewModel?.addressLabel === label;
              return (
                <Pressable
                  key={label}
                  onPress={() => viewModel.setAddressLabel(label)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={({ pressed }) => [
                    styles.labelPill,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.labelText, active && styles.strong, { color: active ? theme.colors.onPrimary : theme.colors.onSurface }]}
                  >
                    {t(`homeCollection.addressLabel.${label}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <CustomInput
            label={t('homeCollection.collectorPhone')}
            value={phone}
            onChangeText={viewModel.setPhone}
            placeholder="01XXXXXXXXX"
            leftIcon="phone-outline"
            keyboardType="phone-pad"
            error={phone && !viewModel?.phoneOk ? phoneHint : undefined}
            compact
          />
          {!phone ? <Text style={[styles.hint, { color: muted }]}>{phoneHint}</Text> : null}
        </View>
      </View>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  strong: {
    fontFamily: fontFamilies.semibold,
  },
  bold: {
    fontFamily: fontFamilies.bold,
  },
  form: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 14,
  },
  block: {
    gap: 8,
  },
  sectionLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  fieldLabel: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  lastIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lastTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  lastText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 2,
  },
  lastMeta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 2,
  },
  locate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  locateTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  locateHint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 2,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  setupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  setupText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  retryText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  zones: {
    gap: 8,
  },
  zoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  zone: {
    flex: 1,
    gap: 2,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  zoneActive: {
    borderWidth: 1.5,
  },
  zoneClosed: {
    borderStyle: 'dashed',
  },
  // Holds the odd last area to half the row.
  zoneGap: {
    flex: 1,
  },
  zoneName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  zoneNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  card: {
    gap: 12,
    borderRadius: 18,
    ...cardOutline,
    padding: 14,
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  labelPill: {
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
  },
  labelText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
  },
  // The compact field keeps 3 under it: the hint sits 4 under the field's edge.
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 1,
  },
});

export default BookingAddressStep;
