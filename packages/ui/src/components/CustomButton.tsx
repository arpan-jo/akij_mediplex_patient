import React, { ComponentProps, memo } from 'react';
import { StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { Button, useTheme } from 'react-native-paper';
import { fontFamilies } from '../theme/typography';

interface CustomButtonProps {
  mode?: 'text' | 'outlined' | 'contained' | 'elevated' | 'contained-tonal';
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** An icon name, or a render function for an image that must keep its own colours. */
  icon?: ComponentProps<typeof Button>['icon'];
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  buttonColor?: string;
  textColor?: string;
}

export const CustomButton = memo<CustomButtonProps>(function CustomButton({
  mode = 'contained',
  onPress,
  loading = false,
  disabled = false,
  icon,
  children,
  style,
  labelStyle,
  buttonColor,
  textColor,
}) {
  const theme = useTheme();
  // Paper writes these two in `primary`; the text tone reads on either theme's surface.
  const inkOnSurface = mode === 'text' || mode === 'outlined' ? theme.colors.onPrimaryContainer : undefined;

  return (
    <Button
      mode={mode}
      onPress={onPress}
      loading={loading}
      disabled={disabled || loading}
      icon={icon}
      style={[styles.button, style]}
      labelStyle={[styles.label, labelStyle]}
      buttonColor={buttonColor}
      textColor={textColor ?? inkOnSurface}
    >
      {children}
    </Button>
  );
});

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    marginVertical: 8,
    paddingVertical: 4,
  },
  label: {
    fontFamily: fontFamilies.semibold,
    fontSize: 15,
  },
});
