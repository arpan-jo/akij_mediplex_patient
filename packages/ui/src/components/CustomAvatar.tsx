import React, { memo, useCallback, useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp, ViewStyle } from 'react-native';
import { Avatar, useTheme } from 'react-native-paper';
import { getFileHeaders } from '@app/core';
import { fontFamilies } from '../theme/typography';

interface CustomAvatarProps {
  type?: 'text' | 'image' | 'icon';
  value: string; // url, character, or icon name
  /** Initials shown when an image `value` is empty or fails to load. */
  fallback?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** The rounded square every avatar is drawn in; rings and overlays on one follow it. */
export const avatarRadius = (size: number) => Math.round(size * 0.29);

/** [ink, tint] an initials avatar wears — picked from the letters, so a person keeps theirs. */
const TINTS = {
  light: [['#0B6B73', '#E0F7F8'], ['#A3224F', '#FBEAF0'], ['#1B7A43', '#E6F6EC'], ['#8F5D00', '#FFF4DB']],
  dark: [['#7FE3E8', '#0F454B'], ['#F59BBE', '#3A1C28'], ['#6FD3A0', '#173126'], ['#F5C26B', '#3A2E14']],
};

const tintOf = (label: string, dark: boolean) => {
  const tints = dark ? TINTS.dark : TINTS.light;
  return tints[Array.from(label).reduce((sum, char) => sum + char.charCodeAt(0), 0) % tints.length];
};

const toInitials = (value?: string): string =>
  String(value ?? '')
    .trim()
    .substring(0, 2)
    .toUpperCase() || '?';

export const CustomAvatar = memo<CustomAvatarProps>(function CustomAvatar({
  type = 'text',
  value,
  fallback,
  size = 40,
  style,
}) {
  const theme = useTheme();
  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => setHasImageError(false), [value]);

  const handleImageError = useCallback(() => setHasImageError(true), []);

  const borderRadius = avatarRadius(size);

  if (type === 'icon') {
    return <Avatar.Icon icon={value} size={size} style={[{ borderRadius }, style]} />;
  }

  if (type === 'image' && value && !hasImageError) {
    return (
      <Image
        // The stored-file endpoint is authenticated and `<Image>` sends no
        // header of its own; `getFileHeaders` supplies one for those urls
        // and nothing for a public one.
        source={{ uri: value, headers: getFileHeaders(value) }}
        style={[
          { width: size, height: size, borderRadius, backgroundColor: theme.colors.surfaceVariant },
          style as StyleProp<ImageStyle>,
        ]}
        onError={handleImageError}
      />
    );
  }

  const label = toInitials(type === 'image' ? fallback : value);
  const [ink, tint] = tintOf(label, theme.dark);
  return (
    <Avatar.Text
      label={label}
      size={size}
      color={ink}
      labelStyle={{ fontFamily: fontFamilies.semibold, fontSize: size * 0.34 }}
      style={[{ borderRadius, backgroundColor: tint }, style]}
    />
  );
});

export default CustomAvatar;
