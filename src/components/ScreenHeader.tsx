import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { fontFamilies } from '@app/ui';
import LanguagePill from './LanguagePill';

interface ScreenHeaderProps {
  title: string;
  /**
   * 'menu' for screens the drawer opens directly, 'back' for anything pushed on
   * top of one. A drawer entry point has nothing to go back to, so it must
   * offer the drawer instead.
   */
  leading: 'menu' | 'back';
  /**
   * Replaces the default drawer/back action. Screens that must not be returned
   * to — a placed booking, for one — send the user somewhere else instead.
   */
  onLeadingPress?: () => void;
  /** Small caption under the title — record counts, progress, etc. */
  subtitle?: string;
  /** Rendered at the far right — avatar, action button, etc. Left out, the language pill is there. */
  right?: React.ReactNode;
}

export const ScreenHeader = memo<ScreenHeaderProps>(function ScreenHeader({
  title,
  leading,
  onLeadingPress,
  subtitle,
  right,
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const handlePress = useCallback(() => {
    if (onLeadingPress) {
      onLeadingPress();
    } else if (leading === 'menu') {
      navigation.dispatch(DrawerActions.openDrawer());
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [leading, onLeadingPress, navigation]);

  return (
    <View style={styles.header}>
      {/* The bar's white runs up behind the status bar; the screen's own top inset stays as it is. */}
      <View
        pointerEvents="none"
        style={[
          styles.bar,
          {
            top: -insets.top,
            backgroundColor: theme.colors.surface,
            borderBottomColor: theme.colors.outlineVariant,
          },
        ]}
      />
      <Pressable
        onPress={handlePress}
        style={styles.leadingButton}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={leading === 'menu' ? t('common.menu') : t('common.cancel')}
      >
        <Icon
          name={leading === 'menu' ? 'menu' : 'chevron-left'}
          size={leading === 'menu' ? 23 : 28}
          color={theme.colors.onSurface}
        />
      </Pressable>

      <View style={styles.titles}>
        {/* Shrinks a little before it is cut — "My Reports & Documents" beside
            the Upload button does not fit a 360dp phone at full size. */}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.title, { color: theme.colors.onSurface }]}
        >
          {title}
        </Text>
        {subtitle ? (
          // Two lines, not one: a sentence such as the review screens' "please
          // check and correct before saving" is cut on a 360dp phone otherwise.
          <Text
            numberOfLines={2}
            style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right === undefined ? <LanguagePill /> : right}
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 56,
    marginBottom: 14,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderBottomWidth: 1,
  },
  leadingButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -6,
  },
  titles: {
    flex: 1,
    marginLeft: 6,
    marginRight: 8,
  },
  title: {
    fontFamily: fontFamilies.semibold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 1,
  },
});

export default ScreenHeader;
