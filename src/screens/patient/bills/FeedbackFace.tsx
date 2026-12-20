import React, { memo, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { useTheme } from 'react-native-paper';
import Svg, { Circle, Path } from 'react-native-svg';
import { FeedbackScore } from '@app/core';

interface FeedbackMood {
  /** The portal's colour for the mood. */
  color: string;
  /** A deeper shade of it, for lines and words on a light background. */
  ink: string;
  mouth: string;
  labelKey: string;
}

/** The portal's five moods: the face's colour, its mouth, and the words for it. */
export const FEEDBACK_MOODS: Record<FeedbackScore, FeedbackMood> = {
  100: { color: '#10B981', ink: '#047857', mouth: 'M14 28 Q24 40 34 28 Z', labelKey: 'feedback.score.excellent' },
  80: { color: '#84CC16', ink: '#4D7C0F', mouth: 'M15 29 Q24 36 33 29', labelKey: 'feedback.score.good' },
  50: { color: '#F59E0B', ink: '#B45309', mouth: 'M16 31 L32 31', labelKey: 'feedback.score.fair' },
  30: { color: '#F97316', ink: '#C2410C', mouth: 'M16 34 Q24 28 32 34', labelKey: 'feedback.score.needsImprovement' },
  0: { color: '#EF4444', ink: '#B91C1C', mouth: 'M14 36 Q24 24 34 36', labelKey: 'feedback.score.dissatisfied' },
};

/** A mood's face: a light wash of its colour with the lines drawn in it, or filled with white lines. */
export const FaceArt = ({ score, size, isFilled }: { score: FeedbackScore; size: number; isFilled: boolean }) => {
  const theme = useTheme();
  const mood = FEEDBACK_MOODS[score];
  const ink = isFilled ? '#FFFFFF' : theme.dark ? mood?.color : mood?.ink;
  const line = { stroke: ink, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={23} fill={mood?.color} fillOpacity={isFilled ? 1 : 0.2} />
      {score === 100 ? (
        <>
          <Path d="M12 20 Q16 14 20 20" fill="none" {...line} />
          <Path d="M28 20 Q32 14 36 20" fill="none" {...line} />
        </>
      ) : (
        <>
          <Circle cx={16} cy={19} r={3} fill={ink} />
          <Circle cx={32} cy={19} r={3} fill={ink} />
        </>
      )}
      <Path d={mood?.mouth} fill={score === 100 ? ink : 'none'} {...line} />
    </Svg>
  );
};

interface FeedbackFaceProps {
  score: FeedbackScore;
  label: string;
  isSelected: boolean;
  onPress: (score: FeedbackScore) => void;
}

/** One answer to a feedback question, as a face to tap: the chosen one fills with colour and grows. */
export const FeedbackFace = memo<FeedbackFaceProps>(function Face({ score, label, isSelected, onPress }) {
  const scale = useRef(new Animated.Value(isSelected ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(scale, { toValue: isSelected ? 1 : 0, speed: 24, bounciness: 10, useNativeDriver: true }).start();
  }, [isSelected, scale]);

  return (
    <Pressable
      onPress={() => onPress(score)}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      style={styles.face}
    >
      <Animated.View
        style={{ transform: [{ scale: scale.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) }] }}
      >
        <FaceArt score={score} size={46} isFilled={isSelected} />
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  face: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default FeedbackFace;
