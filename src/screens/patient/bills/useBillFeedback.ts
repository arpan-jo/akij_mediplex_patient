import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FEEDBACK_COMMENT_MAX,
  FeedbackRepository,
  FeedbackScore,
  PatientFeedback,
  PortalBill,
  serverMessageOf,
  useStores,
} from '@app/core';

/** Whether to offer feedback on a bill: the server's word, and no when it cannot be read. */
export const useFeedbackEnabled = (bill?: PortalBill | null): boolean => {
  const [isEnabled, setIsEnabled] = useState(false);
  // A cancelled bill never takes feedback, so the server is not asked.
  const publicId = bill?.isCancelled ? '' : bill?.publicId ?? '';

  useEffect(() => {
    if (!publicId) return;
    let isCurrent = true;
    FeedbackRepository.isEnabledForBill(publicId)
      .then(enabled => {
        if (isCurrent) setIsEnabled(enabled);
      })
      .catch((error: any) => console.log('isEnabledForBill error ==>', error?.message));
    return () => {
      isCurrent = false;
    };
  }, [publicId]);

  return isEnabled;
};

export interface FeedbackDraft {
  score: FeedbackScore;
  comment: string;
}

const isNotFound = (error: any): boolean => Number(error?.status) === 404;

/** One bill's feedback: opened, answered and sent, by the portal's rules. */
export const useBillFeedback = (billPublicId: string) => {
  const { t } = useTranslation();
  const { toastStore } = useStores();

  const [feedback, setFeedback] = useState<PatientFeedback | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  /** Null once read; the server's words ('' for none) when it could not be. */
  const [error, setError] = useState<string | null>(null);
  /** The server has nothing to ask about this bill. */
  const [isMissing, setIsMissing] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, FeedbackDraft>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Sent just now, not found already sent. */
  const [isJustSent, setIsJustSent] = useState(false);
  const feedbackIdRef = useRef('');
  const isSendingRef = useRef(false);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'initial') setIsLoading(true);
      else setIsRefreshing(true);
      try {
        if (!feedbackIdRef.current) {
          feedbackIdRef.current = await FeedbackRepository.startForBill(billPublicId);
        }
        setFeedback(await FeedbackRepository.getFeedback(feedbackIdRef.current));
        setError(null);
        setIsMissing(false);
      } catch (e: any) {
        console.log('getFeedback error ==>', e?.message);
        // A failed pull keeps what is on screen, answers included.
        if (mode === 'refresh') return;
        setIsMissing(isNotFound(e));
        setError(isNotFound(e) ? null : serverMessageOf(e));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [billPublicId],
  );

  useEffect(() => {
    load();
  }, [load]);

  const setScore = useCallback((questionId: number, score: FeedbackScore) => {
    setDrafts(prev => ({ ...prev, [questionId]: { score, comment: prev?.[questionId]?.comment ?? '' } }));
  }, []);

  const setComment = useCallback((questionId: number, text: string) => {
    setDrafts(prev => {
      const draft = prev?.[questionId];
      if (!draft) return prev;
      return { ...prev, [questionId]: { ...draft, comment: text?.slice(0, FEEDBACK_COMMENT_MAX) ?? '' } };
    });
  }, []);

  const questions = feedback?.questions ?? [];
  const answeredCount = questions.filter(question => drafts?.[question?.questionId]).length;
  const canSubmit = questions.length > 0 && answeredCount === questions.length;

  const submit = async () => {
    if (!canSubmit || isSendingRef.current) return;
    isSendingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await FeedbackRepository.submit(
        feedbackIdRef.current,
        questions.map(question => ({
          questionId: question?.questionId,
          score: drafts?.[question?.questionId]?.score,
          comment: drafts?.[question?.questionId]?.comment,
        })),
      );
      const reason = result?.error ?? '';
      if (result?.ok) {
        setIsJustSent(true);
        setFeedback(prev => result?.feedback ?? (prev ? { ...prev, status: 'submitted', coupon: null } : prev));
      } else if (reason === 'questions_changed') {
        toastStore?.show(t('feedback.questionsChanged'), 'error');
        setDrafts({});
        await load('refresh');
      } else if (reason === 'already_submitted') {
        // Read again: it now says "submitted", with the coupon if there is one.
        await load('refresh');
      } else if (reason === 'expired' || reason === 'closed') {
        setFeedback(prev => (prev ? { ...prev, status: reason } : prev));
      } else {
        toastStore?.show(t(reason === 'comment_too_long' ? 'feedback.commentTooLong' : 'feedback.sendFailed'), 'error');
      }
    } catch (e: any) {
      console.log('submitFeedback error ==>', e?.message);
      if (isNotFound(e)) setIsMissing(true);
      else toastStore?.show(serverMessageOf(e) || t('feedback.sendFailed'), 'error');
    } finally {
      isSendingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    feedback,
    questions,
    isLoading,
    isRefreshing,
    error,
    isMissing,
    isJustSent,
    drafts,
    setScore,
    setComment,
    answeredCount,
    canSubmit,
    isSubmitting,
    submit,
    retry: () => load(),
    refresh: () => load('refresh'),
  };
};

export default useBillFeedback;
