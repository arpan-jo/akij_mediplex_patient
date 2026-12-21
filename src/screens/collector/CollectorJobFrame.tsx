import React, { ReactNode, useCallback, useRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { fontFamilies, useAppTheme } from '@app/ui';
import { useFocusedStatusBar } from '../../hooks/useFocusedStatusBar';
import { useKeyboardOverlap } from '../../hooks/useKeyboardOverlap';
import RecordState from '../patient/reports/RecordState';

const STEP_KEYS = ['collector.step.onTheWay', 'collector.step.arrived', 'collector.step.verify', 'collector.step.collect'];

/** The visit's four steps: those done in teal with a tick, the one at hand in bold. */
const StepBar = ({ active }: { active: number }) => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.steps}>
      {STEP_KEYS.map((key, index) => {
        const isDone = index < active;
        const isNow = index === active;
        return (
          <View key={key} style={styles.step}>
            <View
              style={[styles.stepBar, { backgroundColor: isDone || isNow ? theme.colors.primary : theme.colors.outlineVariant }]}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[
                styles.stepText,
                {
                  color: isDone || isNow ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant,
                  fontFamily: isNow ? fontFamilies.bold : fontFamilies.medium,
                },
              ]}
            >
              {isDone ? `${t(key)} ✓` : t(key)}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

interface CollectorJobFrameProps {
  title: string;
  subtitle?: string;
  /** The status pill, or the call button at the door. */
  right?: ReactNode;
  /** The step at hand — 0 on the way, 2 verify, 3 collect, -1 before going; null for no step bar. */
  activeStep: number | null;
  /** The finished visit's quiet top: on the page's own colour, with no line under it. */
  flat?: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  /** Null when read; the server's words ('' for none) when it failed. */
  error: string | null;
  errorFallback: string;
  onRetry: () => void;
  onRefresh: () => void;
  /** The step's button(s), pinned under the scroll and above the keyboard. */
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * The job screen's frame: a white top running up behind the status bar (back,
 * the job, its state, the four steps), the step's cards, and its button
 * pinned at the bottom.
 */
export const CollectorJobFrame = ({
  title,
  subtitle,
  right,
  activeStep,
  flat = false,
  isLoading,
  isRefreshing,
  error,
  errorFallback,
  onRetry,
  onRefresh,
  footer,
  children,
}: CollectorJobFrameProps) => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  useFocusedStatusBar(theme.dark ? 'light-content' : 'dark-content');
  // The keyboard covers the window's bottom on Android 15+ (edge to edge): the part under the
  // header moves up by what it covers, so the field being typed in and the pinned buttons stay in view.
  const bodyRef = useRef<View>(null);
  const { overlap, isKeyboardOpen, remeasure } = useKeyboardOverlap(bodyRef);
  const isRead = !isLoading && error === null;
  const showFooter = !!footer && isRead;

  const goBack = useCallback(() => {
    if (navigation?.canGoBack?.()) navigation.goBack();
  }, [navigation]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 8,
            backgroundColor: flat ? theme.colors.background : theme.colors.surface,
            borderBottomColor: flat ? 'transparent' : theme.colors.outlineVariant,
          },
        ]}
      >
        <View style={styles.headRow}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            hitSlop={4}
            style={({ pressed }) => [styles.back, pressed ? { backgroundColor: theme.colors.surfaceVariant } : null]}
          >
            <Icon name="chevron-left" size={28} color={theme.colors.onSurface} />
          </Pressable>
          <View style={styles.titles}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.title, { color: theme.colors.onSurface }]}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right ?? null}
        </View>
        {activeStep !== null && isRead ? <StepBar active={activeStep} /> : null}
      </View>

      <View ref={bodyRef} onLayout={remeasure} style={[styles.flex, { paddingBottom: overlap }]}>
        <ScrollView
          style={styles.flex}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: isKeyboardOpen ? 24 : showFooter ? 16 : insets.bottom + 24 },
          ]}
          refreshControl={
            isRead ? (
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={onRefresh}
                colors={[theme.colors.onPrimaryContainer]}
                tintColor={theme.colors.onPrimaryContainer}
                progressBackgroundColor={theme.colors.surface}
              />
            ) : undefined
          }
        >
          {isLoading ? (
            <RecordState loading />
          ) : error !== null ? (
            <RecordState
              isError
              title={errorFallback}
              hint={error || undefined}
              actionLabel={t('reports.tryAgain')}
              onAction={onRetry}
            />
          ) : (
            children
          )}
        </ScrollView>
        {showFooter ? (
          <View
            style={[
              styles.footer,
              {
                backgroundColor: theme.colors.surface,
                borderTopColor: theme.colors.outlineVariant,
                paddingBottom: isKeyboardOpen ? 12 : insets.bottom + 12,
              },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingRight: 16,
    paddingLeft: 6,
    paddingBottom: 14,
    gap: 12,
    borderBottomWidth: 1,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: {
    flex: 1,
    gap: 2,
    marginRight: 6,
  },
  title: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
  },
  subtitle: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
  },
  steps: {
    flexDirection: 'row',
    gap: 6,
    paddingLeft: 10,
  },
  step: {
    flex: 1,
    gap: 6,
  },
  stepBar: {
    height: 4,
    borderRadius: 2,
  },
  stepText: {
    fontSize: 11.5,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
    borderTopWidth: 1,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
  },
});

export default CollectorJobFrame;
