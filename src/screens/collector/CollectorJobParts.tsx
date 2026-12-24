import React, { ReactNode, memo, useRef, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, TextInput, View, ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import { withAlpha } from '../../components/ai/aiPalette';
import { COLLECTOR_DONE, COLLECTOR_WARN, openLink } from './CollectorJobRow';

/** One white card of the job screen. */
export const JobCard = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => {
  const theme = useAppTheme();
  return <View style={[styles.card, { backgroundColor: theme.colors.surface }, style]}>{children}</View>;
};

/** A card's title, with a figure at its right when there is one. */
export const CardTitle = ({ children, right }: { children: ReactNode; right?: ReactNode }) => {
  const theme = useAppTheme();
  return (
    <View style={styles.titleRow}>
      <Text style={[styles.title, { color: theme.colors.onSurface }]}>{children}</Text>
      {right ?? null}
    </View>
  );
};

/** The patient's note, amber, as a note pinned to the job. */
export const NoteCard = memo<{ title: string; text: string }>(function NoteCard({ title, text }) {
  const theme = useAppTheme();
  const [warnInk, warnTint] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  return (
    <View style={[styles.note, { backgroundColor: warnTint }]}>
      <Text style={[styles.noteTitle, { color: warnInk }]}>{title}</Text>
      <Text style={[styles.noteText, { color: theme.colors.onSurface }]}>{text}</Text>
    </View>
  );
});

/** A tube drawn small: its cap colour over a pale body. */
export const TubeIcon = memo<{ colour: string; height?: number }>(function TubeIcon({ colour, height = 32 }) {
  return (
    <View style={[styles.tube, { height, backgroundColor: withAlpha(colour, 0.22) }]}>
      <View style={[styles.tubeCap, { backgroundColor: colour }]} />
    </View>
  );
});

export type PillTone = 'neutral' | 'teal' | 'done' | 'warn';

/** The job's state at the header's right. */
export const StatusPill = memo<{ label: string; tone: PillTone }>(function StatusPill({ label, tone }) {
  const theme = useAppTheme();
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;
  const [warnInk, warnTint] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const [ink, tint] =
    tone === 'teal'
      ? [theme.colors.onPrimaryContainer, theme.colors.primaryContainer]
      : tone === 'done'
        ? [doneInk, doneTint]
        : tone === 'warn'
          ? [warnInk, warnTint]
          : [theme.colors.onSurface, theme.colors.surfaceVariant];
  return label ? (
    <View style={[styles.pill, { backgroundColor: tint }]}>
      <Text numberOfLines={1} style={[styles.pillText, { color: ink }]}>
        {label}
      </Text>
    </View>
  ) : null;
});

/** The round call button at the door's header. */
export const CallButton = memo<{ phone: string }>(function CallButton({ phone }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => openLink(`tel:${phone}`)}
      accessibilityRole="button"
      accessibilityLabel={t('collector.callPatient')}
      hitSlop={4}
      style={({ pressed }) => [
        styles.call,
        { borderColor: theme.colors.outlineVariant, backgroundColor: pressed ? theme.colors.surfaceVariant : 'transparent' },
      ]}
    >
      <Icon name="phone-outline" size={20} color={theme.colors.onPrimaryContainer} />
    </Pressable>
  );
});

/**
 * The patient's code as four boxes over one real input, as the portal draws
 * it: digits only, up to six (a fifth and sixth box appear only as they are typed).
 */
export const OtpBoxes = memo<{ value: string; onChange: (value: string) => void }>(function OtpBoxes({ value, onChange }) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const digits = String(value ?? '');
  const count = Math.max(4, digits.length);
  const at = Math.min(digits.length, count - 1);

  return (
    <Pressable onPress={() => inputRef.current?.focus?.()} accessible={false} style={styles.otpRow}>
      {Array.from({ length: count }, (_, index) => {
        const digit = digits.charAt(index);
        const current = focused && index === at;
        return (
          <View
            key={`otp-${index}`}
            style={[
              styles.otpBox,
              {
                borderWidth: current ? 2 : 1.5,
                borderColor: current ? theme.colors.onPrimaryContainer : digit ? theme.colors.primary : theme.colors.outline,
                backgroundColor: current ? theme.colors.primaryContainer : theme.colors.surface,
              },
            ]}
          >
            <Text style={[styles.otpDigit, { color: theme.colors.onSurface }]}>{digit}</Text>
          </View>
        );
      })}
      {/* The real input lies over the boxes, unseen: a tap anywhere on them types into it. */}
      <TextInput
        ref={inputRef}
        value={digits}
        onChangeText={text => onChange(String(text ?? '').replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={6}
        caretHidden
        // The code is in the patient's app, not in an SMS: no one-time-code autofill to offer someone else's.
        autoComplete="off"
        importantForAutofill="no"
        accessibilityLabel={t('collector.otp')}
        style={[StyleSheet.absoluteFill, styles.otpInput]}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 14,
    gap: 10,
    ...cardOutline,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    flexShrink: 1,
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
  note: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 3,
  },
  noteTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
  },
  noteText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  tube: {
    width: 14,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    overflow: 'hidden',
  },
  tubeCap: {
    height: '30%',
  },
  pill: {
    maxWidth: 140,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12,
  },
  call: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    gap: 10,
  },
  otpBox: {
    flex: 1,
    height: 60,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigit: {
    fontFamily: fontFamilies.bold,
    fontSize: 26,
  },
  otpInput: {
    opacity: 0.02,
    color: 'transparent',
  },
});
