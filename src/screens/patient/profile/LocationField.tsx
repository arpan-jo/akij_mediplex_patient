import React, { memo, useCallback, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { PatientArea, PatientLocation } from '@app/core';
import { CustomInput, fontFamilies } from '@app/ui';
import LocationSheet from './LocationSheet';

const PICKED = '#16A34A';

/** The field only opens the sheet; nothing is typed into it. */
const ignoreText = () => {};

interface LocationFieldProps {
  value: PatientLocation;
  onChange: (location: PatientLocation, area?: PatientArea) => void;
}

/** The profile's Location: a field like the ones around it that opens the map search. */
export const LocationField = memo<LocationFieldProps>(function LocationField({ value, onChange }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => {
    // Another field's keyboard would otherwise stay up behind the sheet.
    Keyboard.dismiss();
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  const label = t('patientProfile.location');
  const isPicked = !!value?.location && value?.lat !== null && value?.lon !== null;

  return (
    <View style={styles.container}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value?.location ?? '' }}
      >
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <CustomInput
            label={label}
            value={value?.location ?? ''}
            onChangeText={ignoreText}
            leftIcon="map-search-outline"
            rightIcon="chevron-right"
            compact
          />
        </View>
      </Pressable>
      {isPicked ? (
        <View style={styles.picked}>
          <Icon name="check-circle" size={14} color={PICKED} />
          <Text style={[styles.pickedText, { color: theme.colors.onSurfaceVariant }]}>
            {t('patientProfile.locationPicked')}
          </Text>
        </View>
      ) : null}

      <LocationSheet visible={isOpen} value={value} onClose={close} onChange={onChange} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingTop: 2,
  },
  pickedText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
});

export default LocationField;
