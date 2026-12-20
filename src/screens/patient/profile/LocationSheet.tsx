import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, IconButton, Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  LOCATION_MAX_LENGTH,
  LocationSuggestion,
  PatientArea,
  PatientLocation,
  areaFromSuggestion,
  locationFromSuggestion,
  shortLocation,
} from '@app/core';
import { CustomBottomSheet, CustomSearchbar, CustomSearchbarHandle, fontFamilies } from '@app/ui';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { useLocationSearch } from './useLocationSearch';

/** The keyboard comes up only in a window that is already on screen. */
const FOCUS_DELAY_MS = 350;

interface LocationSheetProps {
  visible: boolean;
  value: PatientLocation;
  onClose: () => void;
  /** `area` comes with a place picked from the map, and not with typed text. */
  onChange: (location: PatientLocation, area?: PatientArea) => void;
}

/**
 * Finds the patient's area on the map as they type. The search box is at the
 * top of a tall sheet, so the places under it stay clear of the keyboard.
 */
export const LocationSheet = memo<LocationSheetProps>(function LocationSheet({
  visible,
  value,
  onClose,
  onChange,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  // Android already shrinks the sheet's window to the keyboard; iOS lets the keyboard cover it.
  const keyboardHeight = useKeyboardHeight();
  const keyboardRoom = Platform.OS === 'ios' ? keyboardHeight : 0;
  const searchRef = useRef<CustomSearchbarHandle>(null);

  const [text, setText] = useState('');
  const typed = text.trim();
  const { canSearch, isSearching, places, hasFailed, error } = useLocationSearch(text);

  // Each opening starts on an empty search, ready to type.
  useEffect(() => {
    if (!visible) return;
    setText('');
    const timer = setTimeout(() => searchRef.current?.focus?.(), FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  const choose = useCallback(
    (location: PatientLocation, area?: PatientArea) => {
      Keyboard.dismiss();
      onChange(location, area);
      onClose();
    },
    [onChange, onClose],
  );

  const renderPlace = (place: LocationSuggestion, index: number) => {
    const rest = shortLocation(place?.displayName).split(',').slice(1).join(',').trim();
    return (
      <Pressable
        key={`${place?.lat},${place?.lon},${index}`}
        onPress={() => choose(locationFromSuggestion(place), areaFromSuggestion(place))}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.place,
          { borderBottomColor: theme.colors.outlineVariant, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <View style={[styles.placeIcon, { backgroundColor: theme.colors.primaryContainer }]}>
          <Icon name="map-marker-outline" size={18} color={theme.colors.onPrimaryContainer} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.placeName, { color: theme.colors.onSurface }]}>
            {place?.name || shortLocation(place?.displayName)}
          </Text>
          {rest ? (
            <Text numberOfLines={2} style={[styles.placeRest, { color: muted }]}>
              {rest}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <CustomBottomSheet visible={visible} onClose={onClose} style={styles.sheet}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.onSurface }]}>{t('patientProfile.location')}</Text>
        <IconButton
          icon="close"
          size={20}
          onPress={onClose}
          iconColor={theme.colors.onSurface}
          accessibilityLabel={t('common.close')}
          style={styles.close}
        />
      </View>

      <CustomSearchbar
        ref={searchRef}
        value={text}
        onChangeText={next => setText(next?.slice(0, LOCATION_MAX_LENGTH) ?? '')}
        placeholder={t('patientProfile.locationPlaceholder')}
        style={{ backgroundColor: theme.colors.surfaceVariant }}
      />

      {typed ? (
        <Pressable
          onPress={() => choose({ location: typed, lat: null, lon: null })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.typed, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Icon name="pencil-outline" size={17} color={theme.colors.onPrimaryContainer} />
          <Text numberOfLines={2} style={[styles.typedText, { color: theme.colors.onPrimaryContainer }]}>
            {t('patientProfile.locationUseTyped', { text: typed })}
          </Text>
        </Pressable>
      ) : null}

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: keyboardRoom + 12 }}
      >
        {!typed && value?.location ? (
          <View style={[styles.current, { borderColor: theme.colors.outlineVariant }]}>
            <View style={styles.flex}>
              <Text style={[styles.placeRest, { color: muted }]}>{t('patientProfile.locationCurrent')}</Text>
              <Text style={[styles.placeName, { color: theme.colors.onSurface }]}>{value?.location}</Text>
            </View>
            <Pressable
              onPress={() => choose({ location: '', lat: null, lon: null })}
              accessibilityRole="button"
              hitSlop={10}
              style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.removeText, { color: theme.colors.error }]}>
                {t('patientProfile.locationRemove')}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {places.map(renderPlace)}

        {isSearching && !places.length ? (
          <ActivityIndicator size="small" color={theme.colors.onPrimaryContainer} style={styles.state} />
        ) : null}
        {!canSearch ? (
          <Text style={[styles.stateText, { color: muted }]}>{t('patientProfile.locationHint')}</Text>
        ) : null}
        {canSearch && !isSearching && !places.length ? (
          <Text style={[styles.stateText, { color: muted }]}>
            {hasFailed
              ? error || t('patientProfile.locationSearchFailed')
              : t('patientProfile.locationNoMatch')}
          </Text>
        ) : null}
      </ScrollView>
    </CustomBottomSheet>
  );
});

const styles = StyleSheet.create({
  sheet: {
    height: '88%',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
  },
  close: {
    margin: 0,
    marginRight: -8,
  },
  typed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  typedText: {
    flex: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 13.5,
  },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 6,
  },
  remove: {
    minHeight: 32,
    justifyContent: 'center',
  },
  removeText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  placeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeName: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14.5,
  },
  placeRest: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  state: {
    marginVertical: 24,
  },
  stateText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 12,
    paddingVertical: 20,
  },
});

export default LocationSheet;
