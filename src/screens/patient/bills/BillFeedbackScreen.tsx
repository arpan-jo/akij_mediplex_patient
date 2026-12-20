import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { RouteProp, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  FEEDBACK_COMMENT_MAX,
  FEEDBACK_SCORES,
  FeedbackCoupon,
  FeedbackQuestion,
  FeedbackScore,
  formatTaka,
  saveBase64File,
  useStores,
} from '@app/core';
import { CustomButton, CustomInput, fontFamilies } from '@app/ui';
import Code128Barcode from '../../../components/Code128Barcode';
import { useMonthNames } from '../../../hooks/useMonthNames';
import { BillsStackParamList } from '../../../navigation/BillsStackNavigator';
import { DetailCard, RecordDetailScreen } from '../reports/RecordDetail';
import RecordState from '../reports/RecordState';
import { formatRecordDate } from '../reports/reportsUi';
import CouponImage, { couponPngOf } from './CouponImage';
import FeedbackFace, { FEEDBACK_MOODS } from './FeedbackFace';
import { FeedbackDraft, useBillFeedback } from './useBillFeedback';

/** One question: five faces, then the answer in words with a way to add a comment. */
const QuestionCard = ({
  question,
  number,
  draft,
  onScore,
  onComment,
}: {
  question: FeedbackQuestion;
  number: number;
  draft?: FeedbackDraft;
  onScore: (score: FeedbackScore) => void;
  onComment: (text: string) => void;
}) => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const [isCommentOpen, setIsCommentOpen] = useState(false);
  const muted = { color: theme.colors.onSurfaceVariant };
  const text = i18n?.language?.startsWith('bn') ? question?.textBn : question?.textEn;
  const chosen = draft ? FEEDBACK_MOODS[draft?.score] : null;

  return (
    <DetailCard style={styles.card}>
      <View style={styles.questionRow}>
        <View
          style={[styles.number, { backgroundColor: chosen ? theme.colors.primary : theme.colors.primaryContainer }]}
        >
          {chosen ? (
            <Icon name="check-bold" size={14} color={theme.colors.onPrimary} />
          ) : (
            <Text style={[styles.numberText, { color: theme.colors.onPrimaryContainer }]}>{number}</Text>
          )}
        </View>
        <Text style={[styles.question, { color: theme.colors.onSurface }]}>{text ?? ''}</Text>
      </View>
      <View style={styles.faces} accessibilityRole="radiogroup">
        {FEEDBACK_SCORES.map(score => (
          <FeedbackFace
            key={score}
            score={score}
            label={t(FEEDBACK_MOODS[score]?.labelKey)}
            isSelected={draft?.score === score}
            onPress={onScore}
          />
        ))}
      </View>
      {/* One height before and after an answer, so the next question stays where it is. */}
      <View style={styles.under}>
        {chosen ? (
          <>
            <View style={[styles.mood, { backgroundColor: `${chosen?.color}22` }]}>
              <Text style={[styles.moodText, { color: theme.dark ? chosen?.color : chosen?.ink }]}>
                {t(chosen?.labelKey)}
              </Text>
            </View>
            {isCommentOpen ? (
              <Text style={[styles.smallText, muted]}>{`${draft?.comment?.length ?? 0}/${FEEDBACK_COMMENT_MAX}`}</Text>
            ) : (
              <Pressable
                onPress={() => setIsCommentOpen(true)}
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [styles.addComment, pressed ? styles.pressed : null]}
              >
                <Icon name="pencil-outline" size={16} color={theme.colors.onPrimaryContainer} />
                <Text style={[styles.addCommentText, { color: theme.colors.onPrimaryContainer }]}>{t('feedback.addComment')}</Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Text style={[styles.smallText, muted]}>{t('feedback.score.excellent')}</Text>
            <Text style={[styles.smallText, muted]}>{t('feedback.score.dissatisfied')}</Text>
          </>
        )}
      </View>
      {chosen && isCommentOpen ? (
        <CustomInput
          label={t('feedback.commentLabel')}
          placeholder={t('feedback.commentPlaceholder')}
          value={draft?.comment ?? ''}
          onChangeText={onComment}
          multiline
          numberOfLines={2}
          autoFocus
          compact
          style={styles.comment}
        />
      ) : null}
    </DetailCard>
  );
};

/** How far along the answers are: a bar for each question. */
const Progress = ({ done, total }: { done: number; total: number }) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.progress}>
      <View style={styles.bars}>
        {Array.from({ length: total }, (_, index) => (
          <View
            key={index}
            style={[
              styles.bar,
              { backgroundColor: index < done ? theme.colors.primary : theme.colors.primaryContainer },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.smallText, { color: theme.colors.onSurfaceVariant }]}>
        {t('feedback.progress', { done, total })}
      </Text>
    </View>
  );
};

/** Sent: a tick among confetti, and the thanks. */
const SentHeader = ({ title }: { title: string }) => {
  const theme = useTheme();
  const green = FEEDBACK_MOODS[100]?.color;

  return (
    <View style={styles.sent}>
      <Svg width={184} height={112} viewBox="0 0 184 112">
        <Circle cx={92} cy={56} r={50} fill={green} fillOpacity={0.14} />
        <Circle cx={92} cy={56} r={35} fill={green} />
        <Path
          d="M77 57 L88 68 L108 46"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={26} cy={30} r={5} fill={FEEDBACK_MOODS[50]?.color} />
        <Circle cx={12} cy={66} r={3.5} fill={theme.colors.primary} />
        <Circle cx={34} cy={92} r={4} fill={FEEDBACK_MOODS[0]?.color} />
        <Circle cx={156} cy={22} r={4} fill={theme.colors.primary} />
        <Circle cx={172} cy={58} r={5} fill={FEEDBACK_MOODS[80]?.color} />
        <Circle cx={152} cy={92} r={3.5} fill={FEEDBACK_MOODS[30]?.color} />
      </Svg>
      <Text style={[styles.sentTitle, { color: theme.colors.onSurface }]}>{title}</Text>
    </View>
  );
};

/**
 * The thank-you coupon as a ticket: what it gives and until when, then the code
 * to show or scan at the counter. It can be saved to the phone as a picture.
 */
const CouponTicket = ({ coupon, hospitalName }: { coupon: FeedbackCoupon; hospitalName?: string }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { toastStore } = useStores();
  const months = useMonthNames();
  const imageRef = useRef<Svg>(null);
  const [isSaving, setIsSaving] = useState(false);
  const validTo = formatRecordDate(coupon?.validTo, months);
  const validity = validTo ? t('feedback.validUntil', { date: validTo }) : '';
  const amount = coupon?.isPercent ? `${coupon?.discountValue ?? 0}%` : formatTaka(coupon?.discountValue);
  const discount = t('feedback.discount', { amount });
  const onTop = { color: theme.colors.onPrimary };
  const notch = { backgroundColor: theme.colors.background };

  const saveCoupon = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const png = await couponPngOf(imageRef?.current);
      const isSaved = await saveBase64File(png, `coupon-${coupon?.code?.replace(/[^\w-]+/g, '_') ?? ''}.png`);
      // Not saved means the phone's own viewer has opened on it.
      if (isSaved) toastStore?.show(t('fileViewer.downloaded'), 'success');
    } catch (e: any) {
      console.log('saveCoupon error ==>', e?.message);
      toastStore?.show(t('feedback.downloadFailed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <View style={[styles.ticket, { backgroundColor: theme.colors.surface }]}>
        <View style={[styles.ticketTop, { backgroundColor: theme.colors.primary }]}>
          <View style={styles.couponTop}>
            <Icon name="gift-outline" size={18} color={theme.colors.onPrimary} />
            <Text style={[styles.couponTitle, onTop]}>{t('feedback.couponTitle')}</Text>
          </View>
          <Text style={[styles.discount, onTop]}>{discount}</Text>
          {validity ? <Text style={[styles.couponNote, onTop]}>{validity}</Text> : null}
        </View>
        {/* Where the ticket tears: a notch in each side. */}
        <View>
          <View style={[styles.notch, styles.notchLeft, notch]} />
          <View style={[styles.notch, styles.notchRight, notch]} />
        </View>
        <View style={styles.ticketBottom}>
          {/* Black on white in both themes, or a scanner cannot read it. */}
          <View style={styles.barcode}>
            <Code128Barcode value={coupon?.code} height={60} align="center" />
            <Text selectable style={styles.code}>
              {coupon?.code}
            </Text>
          </View>
          <Text style={[styles.couponNote, { color: theme.colors.onSurfaceVariant }]}>{t('feedback.couponHint')}</Text>
        </View>
      </View>
      <View>
        <CouponImage
          svgRef={imageRef}
          coupon={coupon}
          hospitalName={hospitalName}
          discount={discount}
          validity={validity}
        />
        <CustomButton
          mode="contained"
          icon="download"
          onPress={saveCoupon}
          loading={isSaving}
          disabled={isSaving}
          style={styles.submit}
        >
          {t('feedback.downloadCoupon')}
        </CustomButton>
      </View>
    </>
  );
};

/**
 * Feedback on one bill, as the portal's feedback page has it: a face for every
 * question, an optional comment, sent once — and the coupon, when the branch
 * gives one, here again whenever the bill's feedback is opened.
 */
export const BillFeedbackScreen = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<BillsStackParamList, 'BillFeedback'>>();
  const bill = route?.params?.bill;
  const viewModel = useBillFeedback(bill?.publicId ?? '');
  const { feedback, questions, drafts } = viewModel;

  const status = viewModel?.isMissing ? 'missing' : feedback?.status;
  const isOpen = status === 'open';

  return (
    <RecordDetailScreen
      title={t('feedback.title')}
      subtitle={[bill?.billCode, bill?.patientName].filter(Boolean).join(' · ')}
      isLoading={viewModel?.isLoading}
      isRefreshing={viewModel?.isRefreshing}
      error={viewModel?.error}
      errorFallback={t('feedback.openFailed')}
      onRetry={viewModel?.retry}
      onRefresh={viewModel?.refresh}
      bottomPadding={insets.bottom + 24}
      footer={
        isOpen ? (
          <>
            <Progress done={viewModel?.answeredCount ?? 0} total={questions?.length ?? 0} />
            <CustomButton
              mode="contained"
              onPress={viewModel?.submit}
              loading={viewModel?.isSubmitting}
              disabled={!viewModel?.canSubmit || viewModel?.isSubmitting}
              style={styles.submit}
            >
              {t('feedback.submit')}
            </CustomButton>
          </>
        ) : undefined
      }
    >
      {isOpen ? (
        <>
          <View style={[styles.hero, { backgroundColor: theme.colors.primaryContainer }]}>
            <View style={styles.heroText}>
              <Text style={[styles.heading, { color: theme.colors.onSurface }]}>{t('feedback.heading')}</Text>
              <Text style={[styles.intro, { color: theme.colors.onSurfaceVariant }]}>{t('feedback.intro')}</Text>
            </View>
            <Icon name="message-star" size={44} color={theme.colors.onPrimaryContainer} />
          </View>
          {questions?.map((question, index) => (
            <QuestionCard
              key={question?.questionId}
              question={question}
              number={index + 1}
              draft={drafts?.[question?.questionId]}
              onScore={score => viewModel?.setScore(question?.questionId, score)}
              onComment={text => viewModel?.setComment(question?.questionId, text)}
            />
          ))}
        </>
      ) : status === 'submitted' ? (
        <>
          <SentHeader title={t(viewModel?.isJustSent ? 'feedback.thanks' : 'feedback.alreadySent')} />
          {feedback?.coupon ? <CouponTicket coupon={feedback?.coupon} hospitalName={feedback?.hospitalName} /> : null}
        </>
      ) : status === 'expired' ? (
        <RecordState icon="clock-outline" title={t('feedback.expired')} />
      ) : status === 'missing' ? (
        <RecordState icon="message-off-outline" title={t('feedback.unavailable')} />
      ) : (
        <RecordState icon="lock-outline" title={t('feedback.closed')} />
      )}
    </RecordDetailScreen>
  );
};

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    padding: 16,
  },
  heroText: {
    flex: 1,
  },
  heading: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
    lineHeight: 26,
  },
  intro: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  card: {
    borderRadius: 18,
    paddingHorizontal: 12,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 4,
  },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontFamily: fontFamilies.bold,
    fontSize: 13,
  },
  question: {
    flex: 1,
    fontFamily: fontFamilies.semibold,
    fontSize: 15.5,
    lineHeight: 23,
    marginTop: 1,
  },
  faces: {
    flexDirection: 'row',
    marginTop: 10,
  },
  under: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    marginTop: 2,
    paddingHorizontal: 4,
  },
  smallText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  mood: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  moodText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  addComment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addCommentText: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.6,
  },
  comment: {
    marginTop: 8,
    paddingHorizontal: 4,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  submit: {
    borderRadius: 12,
    marginVertical: 0,
  },
  sent: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 20,
    paddingBottom: 12,
  },
  sentTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 19,
    lineHeight: 27,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  ticket: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  ticketTop: {
    alignItems: 'center',
    gap: 2,
    paddingTop: 18,
    paddingBottom: 22,
    paddingHorizontal: 16,
  },
  couponTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  couponTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 13.5,
  },
  discount: {
    fontFamily: fontFamilies.bold,
    fontSize: 32,
    lineHeight: 44,
    textAlign: 'center',
  },
  couponNote: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    textAlign: 'center',
  },
  notch: {
    position: 'absolute',
    top: -12,
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  notchLeft: {
    left: -12,
  },
  notchRight: {
    right: -12,
  },
  ticketBottom: {
    gap: 10,
    padding: 16,
    paddingTop: 18,
  },
  barcode: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
  },
  code: {
    fontFamily: fontFamilies.bold,
    fontSize: 20,
    letterSpacing: 2,
    textAlign: 'center',
    color: '#0A2A2D',
    marginTop: 8,
  },
});

export default BillFeedbackScreen;
