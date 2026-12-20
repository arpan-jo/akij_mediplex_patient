import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FeedbackRepository } from '@app/core';
import { useBillFeedback, useFeedbackEnabled } from './useBillFeedback';

const mockShow = jest.fn();
jest.mock('react-i18next', () => {
  const t = (key: string) => key;
  return { useTranslation: () => ({ t }) };
});
jest.mock('@app/core', () => {
  const toastStore = { show: (...args: any[]) => mockShow(...args) };
  return {
    FEEDBACK_COMMENT_MAX: 500,
    FeedbackRepository: {
      isEnabledForBill: jest.fn(),
      startForBill: jest.fn(),
      getFeedback: jest.fn(),
      submit: jest.fn(),
    },
    serverMessageOf: (error: any) => error?.serverMessage ?? '',
    useStores: () => ({ toastStore }),
  };
});

const repository = FeedbackRepository as jest.Mocked<typeof FeedbackRepository>;
const open = {
  status: 'open' as const,
  hospitalName: '',
  patientFirstName: '',
  questions: [4, 5].map(questionId => ({ questionId, textEn: 'Q', textBn: 'Q' })),
  coupon: null,
};
const coupon = { code: 'FBA2B3C4', isPercent: true, discountValue: 10, validTo: '2027-01-19' };
const submitted = { ...open, status: 'submitted' as const, coupon };

let latest: ReturnType<typeof useBillFeedback>;
const Probe = () => {
  latest = useBillFeedback('b6d1');
  return null;
};
const mount = async () => {
  await act(async () => {
    TestRenderer.create(<Probe />);
  });
};
const answerAll = async () => {
  await act(async () => {
    latest.setScore(4, 0);
    latest.setScore(5, 100);
  });
};
const submit = async () => {
  await act(async () => {
    await latest.submit();
  });
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  repository.startForBill.mockResolvedValue('f-1');
  repository.getFeedback.mockResolvedValue(open);
});

describe('useBillFeedback', () => {
  it('sends only once every question has a face — the zero one counts', async () => {
    repository.submit.mockResolvedValue({ ok: true, error: '', feedback: submitted });
    await mount();
    await act(async () => latest.setScore(4, 0));
    expect(latest.canSubmit).toBe(false);
    await submit();
    expect(repository.submit).not.toHaveBeenCalled();

    await answerAll();
    await act(async () => latest.setComment(4, 'Too slow'));
    await submit();

    expect(repository.submit.mock.calls).toEqual([
      ['f-1', [
        { questionId: 4, score: 0, comment: 'Too slow' },
        { questionId: 5, score: 100, comment: '' },
      ]],
    ]);
    expect(latest.feedback).toMatchObject({ status: 'submitted', coupon });
    expect(latest.isJustSent).toBe(true);
  });

  it('keeps a comment when the face is changed, and cuts it at the limit', async () => {
    await mount();
    await act(async () => latest.setScore(4, 100));
    await act(async () => latest.setComment(4, 'a'.repeat(600)));
    await act(async () => latest.setScore(4, 50));

    expect(latest.drafts[4]?.score).toBe(50);
    expect(latest.drafts[4]?.comment).toHaveLength(500);
  });

  it('a second tap while sending sends nothing more', async () => {
    let answer: (value: any) => void = () => {};
    repository.submit.mockImplementation(() => new Promise(resolve => (answer = resolve)));
    await mount();
    await answerAll();
    await act(async () => {
      latest.submit();
      latest.submit();
    });
    await act(async () => answer({ ok: true, error: '', feedback: submitted }));

    expect(repository.submit).toHaveBeenCalledTimes(1);
  });

  it('asks again when the questions changed', async () => {
    repository.submit.mockResolvedValue({ ok: false, error: 'questions_changed', feedback: null });
    await mount();
    await answerAll();
    await submit();

    expect(latest.drafts).toEqual({});
    expect(repository.getFeedback).toHaveBeenCalledTimes(2);
    expect(mockShow).toHaveBeenCalledWith('feedback.questionsChanged', 'error');
  });

  it('shows the coupon of a feedback already sent elsewhere', async () => {
    repository.submit.mockResolvedValue({ ok: false, error: 'already_submitted', feedback: null });
    repository.getFeedback.mockResolvedValueOnce(open).mockResolvedValueOnce(submitted);
    await mount();
    await answerAll();
    await submit();

    expect(latest.feedback).toMatchObject({ status: 'submitted', coupon });
    expect(latest.isJustSent).toBe(false);
    expect(mockShow).not.toHaveBeenCalled();
  });

  it('says expired when the time ran out while answering', async () => {
    repository.submit.mockResolvedValue({ ok: false, error: 'expired', feedback: null });
    await mount();
    await answerAll();
    await submit();

    expect(latest.feedback?.status).toBe('expired');
  });

  it('keeps the answers when sending fails, with the server’s words first', async () => {
    repository.submit.mockRejectedValue({ serverMessage: 'Try later.' });
    await mount();
    await answerAll();
    await submit();

    expect(mockShow).toHaveBeenCalledWith('Try later.', 'error');
    expect(latest.canSubmit).toBe(true);
    expect(latest.isSubmitting).toBe(false);
  });

  it('tells a bill with nothing to ask from a failure', async () => {
    repository.startForBill.mockRejectedValueOnce({ status: 404 });
    await mount();
    expect(latest).toMatchObject({ isMissing: true, error: null, isLoading: false });

    repository.startForBill.mockRejectedValueOnce({ status: 500, serverMessage: 'Down.' });
    await mount();
    expect(latest).toMatchObject({ isMissing: false, error: 'Down.' });
  });
});

describe('useFeedbackEnabled', () => {
  let isEnabled = false;
  const Flag = ({ bill }: { bill: any }) => {
    isEnabled = useFeedbackEnabled(bill);
    return null;
  };
  const show = async (bill: any) => {
    await act(async () => {
      TestRenderer.create(<Flag bill={bill} />);
    });
  };

  it('follows the server, and is off when it cannot be read', async () => {
    repository.isEnabledForBill.mockResolvedValueOnce(true);
    await show({ publicId: 'b6d1' });
    expect(isEnabled).toBe(true);

    repository.isEnabledForBill.mockRejectedValueOnce(new Error('offline'));
    await show({ publicId: 'b6d1' });
    expect(isEnabled).toBe(false);
  });

  it('does not ask for a cancelled bill, or one without a public id', async () => {
    await show({ publicId: 'b6d1', isCancelled: true });
    await show({ publicId: '' });
    expect(repository.isEnabledForBill).not.toHaveBeenCalled();
  });
});
