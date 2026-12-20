import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useStores } from '@app/core';
import { fontFamilies } from '@app/ui';

/** "বাং | EN" at the end of a header: a tap switches the app to the other language. */
export const LanguagePill = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { languageStore } = useStores();
  const isBangla = i18n?.language === 'bn';
  const inkOf = (active: boolean) => ({
    color: active ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant,
  });

  return (
    <Pressable
      onPress={() => languageStore?.setLanguage?.(isBangla ? 'en' : 'bn')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${t('settings.languageSection')}: ${isBangla ? 'বাংলা' : 'English'}`}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text style={[styles.text, inkOf(isBangla)]}>বাং</Text>
      <View style={[styles.divider, { backgroundColor: theme.colors.outlineVariant }]} />
      <Text style={[styles.text, inkOf(!isBangla)]}>EN</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  pill: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
  },
  text: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
  },
  divider: {
    width: 1,
    height: 12,
  },
});

export default LanguagePill;
