import apiRequest from '../network/apiRequest';
import { FeedbackRepository } from './FeedbackRepository';

jest.mock('../network/apiRequest', () => ({ __esModule: true, default: jest.fn() }));

const request = apiRequest as jest.MockedFunction<typeof apiRequest>;
const sent = () => request.mock.calls?.[0]?.[0] as any;

beforeEach(() => request.mockReset());

describe('FeedbackRepository.isEnabledForBill', () => {
  it('reads the flag off the public bill, and is false when the server sends none', async () => {
    request.mockResolvedValueOnce({ feedbackEnabled: true }).mockResolvedValueOnce({}).mockResolvedValueOnce(null);

    expect(await FeedbackRepository.isEnabledForBill('b6d1')).toBe(true);
    expect(sent()).toMatchObject({ url: '/hms/public/bills/b6d1', method: 'GET' });
    expect(await FeedbackRepository.isEnabledForBill('b6d1')).toBe(false);
    expect(await FeedbackRepository.isEnabledForBill('b6d1')).toBe(false);
  });
});

describe('FeedbackRepository.startForBill', () => {
  it('gives the feedback id of the bill', async () => {
    request.mockResolvedValueOnce({ feedbackId: 'f-1' });

    expect(await FeedbackRepository.startForBill('b6d1')).toBe('f-1');
    expect(sent()).toMatchObject({ url: '/hms/public/bills/b6d1/feedback', method: 'POST' });
  });

  it('fails when the answer has no id', async () => {
    request.mockResolvedValueOnce({});
    await expect(FeedbackRepository.startForBill('b6d1')).rejects.toThrow();
  });
});

describe('FeedbackRepository.getFeedback', () => {
  it('reads the questions, English standing in for a missing Bangla text', async () => {
    request.mockResolvedValueOnce({
      status: 'open',
      hospitalName: 'MGM Health',
      patientFirstName: 'Abir',
      questions: [
        { questionId: 4, textEn: 'How was the billing desk?', textBn: 'বিলিং কেমন ছিল?' },
        { questionId: 5, textEn: 'How was the lab?', textBn: null },
        null,
      ],
    });

    expect(await FeedbackRepository.getFeedback('f-1')).toEqual({
      status: 'open',
      hospitalName: 'MGM Health',
      patientFirstName: 'Abir',
      questions: [
        { questionId: 4, textEn: 'How was the billing desk?', textBn: 'বিলিং কেমন ছিল?' },
        { questionId: 5, textEn: 'How was the lab?', textBn: 'How was the lab?' },
      ],
      coupon: null,
    });
  });

  it('is closed when open with nothing to ask, or in a state this app does not know', async () => {
    request.mockResolvedValueOnce({ status: 'open', questions: [] }).mockResolvedValueOnce({ status: 'paused' });

    expect((await FeedbackRepository.getFeedback('f-1')).status).toBe('closed');
    expect((await FeedbackRepository.getFeedback('f-1')).status).toBe('closed');
  });

  it('reads the coupon of a sent feedback', async () => {
    request.mockResolvedValueOnce({
      status: 'submitted',
      coupon: { code: 'FBA2B3C4', discountType: 'percent', discountValue: 10, validTo: '2027-01-19' },
    });

    expect(await FeedbackRepository.getFeedback('f-1')).toMatchObject({
      status: 'submitted',
      coupon: { code: 'FBA2B3C4', isPercent: true, discountValue: 10, validTo: '2027-01-19' },
    });
  });
});

describe('FeedbackRepository.submit', () => {
  it('sends every score, a zero too, and a comment only when there is one', async () => {
    request.mockResolvedValueOnce({ ok: true, feedback: { status: 'submitted' } });

    const result = await FeedbackRepository.submit('f-1', [
      { questionId: 4, score: 0, comment: ' Too slow ' },
      { questionId: 5, score: 100, comment: '   ' },
    ]);

    expect(sent()).toMatchObject({ url: '/hms/public/feedback/f-1', method: 'POST' });
    expect(sent()?.data).toEqual({
      answers: [
        { questionId: 4, score: 0, comment: 'Too slow' },
        { questionId: 5, score: 100 },
      ],
    });
    expect(result).toMatchObject({ ok: true, error: '', feedback: { status: 'submitted', coupon: null } });
  });

  it('gives the reason of a refusal', async () => {
    request.mockResolvedValueOnce({ ok: false, error: 'already_submitted' }).mockResolvedValueOnce(null);

    expect(await FeedbackRepository.submit('f-1', [])).toEqual({ ok: false, error: 'already_submitted', feedback: null });
    expect((await FeedbackRepository.submit('f-1', [])).error).toBe('unknown');
  });
});
