import React, { memo } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { fontFamilies, useAppTheme } from '@app/ui';

/**
 * primary — the step to take; dark — leave or take (deep teal); danger — a final no;
 * outline — a quiet second choice; outlineTeal — print; tonal — a link out (Maps);
 * textDanger — "Can't collect" under the step.
 */
export type CollectorButtonTone = 'primary' | 'dark' | 'danger' | 'outline' | 'outlineTeal' | 'tonal' | 'textDanger';

interface CollectorButtonProps {
  label: string;
  onPress: () => void;
  tone?: CollectorButtonTone;
  /** sm 40 dp, md 44 dp, lg 52 dp (the pinned step button). */
  size?: 'sm' | 'md' | 'lg';
  /** A MaterialCommunityIcons name before the label. */
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const HEIGHT = { sm: 40, md: 44, lg: 52 } as const;

/**
 * The collector screens' button. A label too long for a 360 dp phone shrinks a
 * little instead of ending in "…" — Paper's button pads its label too much to
 * fit three to a row there.
 */
export const CollectorButton = memo<CollectorButtonProps>(function CollectorButton({
  label,
  onPress,
  tone = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}) {
  const theme = useAppTheme();
  const colours: Record<CollectorButtonTone, { bg: string; ink: string; border?: string; icon?: string }> = {
    primary: { bg: theme.colors.primary, ink: theme.colors.onPrimary },
    dark: { bg: theme.colors.secondary, ink: theme.colors.onSecondary },
    danger: { bg: theme.colors.error, ink: theme.colors.onError },
    outline: {
      bg: theme.colors.surface,
      ink: theme.colors.onSurface,
      border: theme.colors.outlineVariant,
      icon: theme.colors.onPrimaryContainer,
    },
    outlineTeal: { bg: theme.colors.surface, ink: theme.colors.onPrimaryContainer, border: theme.colors.primary },
    tonal: { bg: theme.colors.primaryContainer, ink: theme.colors.onPrimaryContainer },
    textDanger: { bg: 'transparent', ink: theme.colors.error },
  };
  const colour = colours[tone] ?? colours.primary;
  const off = disabled || loading;
  const strong = tone === 'primary' || tone === 'dark' || tone === 'danger' || tone === 'tonal';

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height: HEIGHT[size] ?? HEIGHT.md,
          borderRadius: size === 'lg' ? 14 : 12,
          backgroundColor: colour.bg,
          borderColor: colour.border ?? 'transparent',
          borderWidth: colour.border ? 1 : 0,
          opacity: disabled && !loading ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colour.ink} />
      ) : icon ? (
        <Icon name={icon} size={size === 'lg' ? 20 : 18} color={colour.icon ?? colour.ink} />
      ) : null}
      {/* No words while a narrow button spins: the spinner alone, centred. */}
      {label ? (
        <View style={styles.labelBox}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[
              styles.label,
              {
                color: colour.ink,
                fontFamily: strong ? fontFamilies.bold : fontFamilies.semibold,
                fontSize: size === 'lg' ? 15 : size === 'sm' ? 13.5 : 14,
              },
            ]}
          >
            {label}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  // Lets a long label give way (and shrink) beside the icon rather than push the row wide.
  labelBox: {
    flexShrink: 1,
  },
  label: {
    textAlign: 'center',
  },
});

export default CollectorButton;
