/**
 * Patient Feedback on a bill, through the same public routes as the portal's
 * report page and feedback page: the bill says whether its branch takes
 * feedback, the bill's feedback is opened (made on the first call, the same one
 * after that), and the answers are sent once. The branch may thank the patient
 * with a coupon. The server sends error codes here, not words.
 */
import { API_URL } from '@env';
import apiRequest from '../network/apiRequest';
import { ENDPOINTS } from '../network/endpoints';

/** The five answers the server takes, best first. */
export const FEEDBACK_SCORES = [100, 80, 50, 30, 0] as const;
export type FeedbackScore = (typeof FEEDBACK_SCORES)[number];

/** The server refuses a longer comment. */
export const FEEDBACK_COMMENT_MAX = 500;

/** `closed` also stands for a status this app does not know, as on the portal. */
export type FeedbackStatus = 'open' | 'submitted' | 'expired' | 'closed';

export interface FeedbackQuestion {
  questionId: number;
  textEn: string;
  /** The English text when no Bangla one is set. */
  textBn: string;
}

export interface FeedbackCoupon {
  code: string;
  /** 'percent', or an amount in taka. */
  isPercent: boolean;
  discountValue: number;
  /** 'YYYY-MM-DD'. */
  validTo: string;
}

export interface PatientFeedback {
  status: FeedbackStatus;
  hospitalName: string;
  patientFirstName: string;
  questions: FeedbackQuestion[];
  /** Only once submitted, and only when the branch gives one. */
  coupon: FeedbackCoupon | null;
}

export interface FeedbackAnswer {
  questionId: number;
  score: FeedbackScore;
  comment?: string;
}

export interface FeedbackSubmitResult {
  ok: boolean;
  /** expired | closed | already_submitted | questions_changed | invalid_score | comment_too_long; '' when sent. */
  error: string;
  feedback: PatientFeedback | null;
}

const toText = (value: any): string => String(value ?? '').trim();

const STATUSES: FeedbackStatus[] = ['open', 'submitted', 'expired', 'closed'];

const toCoupon = (raw: any): FeedbackCoupon | null => {
  const code = toText(raw?.code);
  if (!code) return null;
  return {
    code,
    isPercent: toText(raw?.discountType).toLowerCase() === 'percent',
    discountValue: Number(raw?.discountValue ?? 0) || 0,
    validTo: toText(raw?.validTo).slice(0, 10),
  };
};

const toFeedback = (raw: any): PatientFeedback => {
  const status = toText(raw?.status).toLowerCase() as FeedbackStatus;
  const questions: FeedbackQuestion[] = (Array.isArray(raw?.questions) ? raw.questions : [])
    .map((question: any) => ({
      questionId: Number(question?.questionId ?? 0) || 0,
      textEn: toText(question?.textEn),
      textBn: toText(question?.textBn) || toText(question?.textEn),
    }))
    .filter((question: FeedbackQuestion) => question?.questionId > 0);

  return {
    // Open with nothing to ask is as good as closed.
    status: !STATUSES.includes(status) || (status === 'open' && !questions.length) ? 'closed' : status,
    hospitalName: toText(raw?.hospitalName),
    patientFirstName: toText(raw?.patientFirstName),
    questions,
    coupon: toCoupon(raw?.coupon),
  };
};

const feedbackPath = (feedbackId: string) =>
  `${ENDPOINTS.publicFeedback}/${encodeURIComponent(toText(feedbackId))}`;

const billPath = (billPublicId: string) =>
  `${ENDPOINTS.publicBills}/${encodeURIComponent(toText(billPublicId))}`;

export const FeedbackRepository = {
  /** `GET /hms/public/bills/{publicId}` — whether the bill's branch takes feedback; false on an older server. */
  isEnabledForBill: async (billPublicId: string): Promise<boolean> => {
    const response = await apiRequest<any>({ url: billPath(billPublicId), method: 'GET', baseUrl: API_URL });
    return response?.feedbackEnabled === true;
  },

  /**
   * `POST /hms/public/bills/{publicId}/feedback` — the bill's feedback id, made on
   * the first call. Its time to answer starts then, so call it only when the
   * patient asks. A 404 means there is nothing to ask about this bill.
   */
  startForBill: async (billPublicId: string): Promise<string> => {
    const response = await apiRequest<any>({
      url: `${billPath(billPublicId)}/feedback`,
      method: 'POST',
      baseUrl: API_URL,
      data: {},
    });
    const feedbackId = toText(response?.feedbackId);
    if (!feedbackId) throw new Error('No feedback id returned');
    return feedbackId;
  },

  /** `GET /hms/public/feedback/{id}` — the questions, or what became of them. */
  getFeedback: async (feedbackId: string): Promise<PatientFeedback> => {
    const response = await apiRequest<any>({ url: feedbackPath(feedbackId), method: 'GET', baseUrl: API_URL });
    return toFeedback(response);
  },

  /** `POST /hms/public/feedback/{id}` — every question answered, once. A refusal comes back as `ok: false`. */
  submit: async (feedbackId: string, answers: FeedbackAnswer[]): Promise<FeedbackSubmitResult> => {
    const response = await apiRequest<any>({
      url: feedbackPath(feedbackId),
      method: 'POST',
      baseUrl: API_URL,
      data: {
        answers: (answers ?? []).map(answer => {
          const comment = toText(answer?.comment).slice(0, FEEDBACK_COMMENT_MAX);
          return {
            questionId: answer?.questionId,
            score: answer?.score,
            ...(comment ? { comment } : {}),
          };
        }),
      },
    });
    const ok = response?.ok === true;
    return {
      ok,
      error: ok ? '' : toText(response?.error) || 'unknown',
      feedback: response?.feedback ? toFeedback(response?.feedback) : null,
    };
  },
};

export default FeedbackRepository;
