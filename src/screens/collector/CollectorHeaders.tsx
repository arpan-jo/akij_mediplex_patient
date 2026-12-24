import React, { memo, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamilies, useAppTheme } from '@app/ui';
import LanguagePill from '../../components/LanguagePill';
import { COLLECTOR_HERO } from './CollectorJobRow';

/**
 * The duty switch's track and knob — drawn here so it reads on the deep teal and on white alike.
 * `busy`: the duty call is out — a spinner turns in the knob, so the switch keeps its size.
 */
export const DutyTrack = memo<{ on: boolean; size?: 'md' | 'lg'; offColor: string; busy?: boolean }>(function DutyTrack({
  on,
  size = 'md',
  offColor,
  busy = false,
}) {
  const theme = useAppTheme();
  const width = size === 'lg' ? 48 : 44;
  const height = size === 'lg' ? 28 : 26;
  const knob = height - 6;
  const progress = useRef(new Animated.Value(on ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: on ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  }, [on, progress]);

  return (
    <View style={{ width, height, borderRadius: height / 2, backgroundColor: on ? theme.colors.primary : offColor }}>
      <Animated.View
        style={[
          styles.knob,
          {
            width: knob,
            height: knob,
            borderRadius: knob / 2,
            transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, width - knob - 6] }) }],
          },
        ]}
      >
        {busy ? <ActivityIndicator size={14} color={theme.colors.primary} /> : null}
      </Animated.View>
    </View>
  );
});

export interface HeaderStat {
  key: string;
  label: string;
  value: string;
  /** Opens where the figure comes from; none — a plain figure. */
  onPress?: () => void;
}

interface CollectorJobsHeaderProps {
  greeting: string;
  title: string;
  onDuty: boolean;
  /** A step is out (here or on a job screen): the switch waits. */
  dutyHeld: boolean;
  /** The duty call itself is out: the switch shows it working. */
  dutyBusy: boolean;
  onDutyChange: (onDuty: boolean) => void;
  stats: HeaderStat[];
}

/**
 * The jobs tab's deep-teal top: the greeting and title, the duty switch, and
 * the day in three figures. It runs up behind the status bar.
 */
export const CollectorJobsHeader = memo<CollectorJobsHeaderProps>(function CollectorJobsHeader({
  greeting,
  title,
  onDuty,
  dutyHeld,
  dutyBusy,
  onDutyChange,
  stats,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const ink = theme.colors.onSecondary;
  const dutyLabel = onDuty ? t('collector.onDuty') : t('collector.offDuty');

  return (
    <View style={[styles.hero, { backgroundColor: theme.colors.secondary, paddingTop: insets.top + 18 }]}>
      <View style={styles.heroTop}>
        <View style={styles.flex}>
          {greeting ? (
            <Text numberOfLines={1} style={[styles.greeting, { color: COLLECTOR_HERO.muted }]}>
              {greeting}
            </Text>
          ) : null}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.heroTitle, { color: ink }]}>
            {title}
          </Text>
        </View>
        <Pressable
          onPress={() => onDutyChange(!onDuty)}
          disabled={dutyHeld}
          accessibilityRole="switch"
          accessibilityLabel={dutyLabel}
          accessibilityState={{ checked: onDuty, disabled: dutyHeld, busy: dutyBusy }}
          hitSlop={4}
          style={({ pressed }) => [
            styles.dutyPill,
            // Dimmed while another step holds it; its own call stays bright so the spinner reads.
            {
              backgroundColor: COLLECTOR_HERO.glassStrong,
              opacity: dutyHeld && !dutyBusy ? 0.6 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text numberOfLines={1} style={[styles.dutyText, { color: ink }]}>
            {dutyLabel}
          </Text>
          <DutyTrack on={onDuty} offColor={COLLECTOR_HERO.track} busy={dutyBusy} />
        </Pressable>
      </View>
      <View style={styles.stats}>
        {(stats ?? []).map(stat => {
          const body = (
            <>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.statValue, { color: ink }]}>
                {stat.value}
              </Text>
              {/* "Cash in hand" shrinks a little on a narrow phone rather than being cut short. */}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={[styles.statLabel, { color: COLLECTOR_HERO.muted }]}
              >
                {stat.label}
              </Text>
            </>
          );
          return stat.onPress ? (
            <Pressable
              key={stat.key}
              onPress={stat.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${stat.label}: ${stat.value}`}
              style={({ pressed }) => [styles.stat, { backgroundColor: COLLECTOR_HERO.glass, opacity: pressed ? 0.8 : 1 }]}
            >
              {body}
            </Pressable>
          ) : (
            <View
              key={stat.key}
              accessible
              accessibilityLabel={`${stat.label}: ${stat.value}`}
              style={[styles.stat, { backgroundColor: COLLECTOR_HERO.glass }]}
            >
              {body}
            </View>
          );
        })}
      </View>
    </View>
  );
});

/** The Route and Handover tabs' top: a title and one line under it, on white up behind the status bar. */
export const CollectorTabHeader = memo<{ title: string; subtitle?: string }>(function CollectorTabHeader({ title, subtitle }) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.plain,
        {
          paddingTop: insets.top + 14,
          backgroundColor: theme.colors.surface,
          borderBottomColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <View style={styles.flex}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.plainTitle, { color: theme.colors.onSurface }]}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} style={[styles.plainSubtitle, { color: theme.colors.onSurfaceVariant }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {/* As on every screen header in the app. */}
      <LanguagePill />
    </View>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  knob: {
    position: 'absolute',
    top: 3,
    left: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greeting: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  heroTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 21,
    marginTop: 2,
  },
  dutyPill: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    paddingLeft: 12,
    paddingRight: 7,
    flexShrink: 1,
  },
  dutyText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
    flexShrink: 1,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
  },
  stat: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    gap: 2,
  },
  statValue: {
    fontFamily: fontFamilies.bold,
    fontSize: 20,
  },
  statLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
  },
  plain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  plainTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 19,
  },
  plainSubtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
});
