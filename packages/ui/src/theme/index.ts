import { MD3LightTheme, MD3DarkTheme, configureFonts, useTheme } from 'react-native-paper';
import { DefaultTheme as NavLightTheme, DarkTheme as NavDarkTheme } from '@react-navigation/native';
import { fontFamilies } from './typography';

const customFonts = configureFonts({
  config: {
    displayLarge: { fontFamily: fontFamilies.bold, letterSpacing: 0, fontSize: 57, lineHeight: 64 },
    displayMedium: { fontFamily: fontFamilies.semibold, letterSpacing: 0, fontSize: 45, lineHeight: 52 },
    displaySmall: { fontFamily: fontFamilies.regular, letterSpacing: 0, fontSize: 36, lineHeight: 44 },
    headlineLarge: { fontFamily: fontFamilies.bold, letterSpacing: 0, fontSize: 32, lineHeight: 40 },
    headlineMedium: { fontFamily: fontFamilies.semibold, letterSpacing: 0, fontSize: 28, lineHeight: 36 },
    headlineSmall: { fontFamily: fontFamilies.regular, letterSpacing: 0, fontSize: 24, lineHeight: 32 },
    titleLarge: { fontFamily: fontFamilies.bold, letterSpacing: 0, fontSize: 22, lineHeight: 28 },
    titleMedium: { fontFamily: fontFamilies.medium, letterSpacing: 0.15, fontSize: 16, lineHeight: 24 },
    titleSmall: { fontFamily: fontFamilies.regular, letterSpacing: 0.1, fontSize: 14, lineHeight: 20 },
    labelLarge: { fontFamily: fontFamilies.semibold, letterSpacing: 0.1, fontSize: 14, lineHeight: 20 },
    labelMedium: { fontFamily: fontFamilies.medium, letterSpacing: 0.5, fontSize: 12, lineHeight: 16 },
    labelSmall: { fontFamily: fontFamilies.regular, letterSpacing: 0.5, fontSize: 11, lineHeight: 16 },
    bodyLarge: { fontFamily: fontFamilies.regular, letterSpacing: 0.15, fontSize: 16, lineHeight: 24 },
    bodyMedium: { fontFamily: fontFamilies.regular, letterSpacing: 0.25, fontSize: 14, lineHeight: 20 },
    bodySmall: { fontFamily: fontFamilies.regular, letterSpacing: 0.4, fontSize: 12, lineHeight: 16 },
  },
});

/**
 * The edge of every card: a hairline in place of a shadow. A see-through grey,
 * so the one static style sits right on both themes' surfaces.
 */
export const cardOutline = { borderWidth: 1, borderColor: 'rgba(85, 110, 112, 0.18)' };

// Akij Mediplex: the brand teal carries the actions, under a dark teal ink.
// Tune these and the whole app follows — screens read from `theme.colors`,
// never a hardcoded hex.
export const AppLightTheme = {
  ...MD3LightTheme,
  fonts: customFonts,
  roundness: 10, // design uses ~10px corners on inputs, chips and buttons
  colors: {
    ...MD3LightTheme.colors,
    primary: '#2CCED6', // primary buttons, selected chips, the sign-in hero
    onPrimary: '#0A2A2D', // white on this teal is under 2:1
    primaryContainer: '#E0F7F8', // icon tiles, soft badges
    onPrimaryContainer: '#0B6B73', // teal text and icons
    secondary: '#0B444A',
    onSecondary: '#FFFFFF',
    tertiary: '#2CCED6',
    onTertiary: '#0A2A2D',
    tertiaryContainer: '#E3F8F9',
    onTertiaryContainer: '#0B7F86', // specialties and other secondary teal text
    background: '#F6FAFA',
    surface: '#FFFFFF',
    surfaceVariant: '#EDF2F2',
    onSurface: '#14201F',
    onSurfaceVariant: '#55595C',
    outline: '#7A8889', // the edge of a field: 3.7:1 on white
    outlineVariant: '#E2E8E8',
    error: '#B3261E',
    // A note that asks the patient to do something, short of an error (amber).
    caution: '#B45309',
    // Paper's raised surfaces — dialogs (level3), menus (level2), search bars
    // (level3). Its defaults are a lilac; these follow the app's grey.
    elevation: {
      level0: 'transparent',
      level1: '#F4F9F9',
      level2: '#EEF6F6',
      level3: '#E7F1F1',
      level4: '#E3EFEF',
      level5: '#DFECEC',
    },
    // AI Assist — its dark console, and the cyan glow that marks what is AI's.
    aiGlow: '#22D3EE',
    aiConsole: '#06262A',
    aiConsoleRaised: '#0C444A',
    onAiConsole: '#E3F8F9',
    onAiConsoleMuted: '#8FC4C8',
  },
};

export const AppDarkTheme = {
  ...MD3DarkTheme,
  fonts: customFonts,
  roundness: 10,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#2CCED6',
    onPrimary: '#0A2A2D',
    primaryContainer: '#0F454B',
    onPrimaryContainer: '#B5F1F4',
    secondary: '#0B3338',
    onSecondary: '#FFFFFF',
    tertiary: '#2CCED6',
    onTertiary: '#0A2A2D',
    tertiaryContainer: '#0F454B',
    onTertiaryContainer: '#7FE3E8',
    background: '#0E1314',
    surface: '#171D1E',
    surfaceVariant: '#232B2C',
    onSurface: '#E6EAEA',
    onSurfaceVariant: '#9BA6A7',
    outlineVariant: '#2B3435',
    error: '#F2B8B5',
    caution: '#FBBF24',
    // Paper's raised surfaces — dialogs (level3), menus (level2), search bars
    // (level3). Its defaults are a purple grey; these follow the app's.
    elevation: {
      level0: 'transparent',
      level1: '#161C1D',
      level2: '#1B2223',
      level3: '#202829',
      level4: '#232C2D',
      level5: '#263031',
    },
    aiGlow: '#67E8F9',
    aiConsole: '#041A1D',
    aiConsoleRaised: '#0B3338',
    onAiConsole: '#E3F8F9',
    onAiConsoleMuted: '#7FB0B5',
  },
};

/** The app's theme, including the colours Paper does not name. */
export type AppTheme = typeof AppLightTheme;

/** `useTheme` typed with the app's own colours — `theme.colors.aiGlow` and the like. */
export const useAppTheme = () => useTheme<AppTheme>();

export const NavigationLightTheme = {
  ...NavLightTheme,
  colors: {
    ...NavLightTheme.colors,
    primary: '#2CCED6',
    background: '#F6FAFA',
    card: '#FFFFFF',
    text: '#14201F',
    border: '#E2E8E8',
    notification: '#B3261E',
  },
};

export const NavigationDarkTheme = {
  ...NavDarkTheme,
  colors: {
    ...NavDarkTheme.colors,
    primary: '#2CCED6',
    background: '#0E1314',
    card: '#171D1E',
    text: '#E6EAEA',
    border: '#2B3435',
    notification: '#F2B8B5',
  },
};
