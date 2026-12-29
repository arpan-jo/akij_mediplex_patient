const mockGetTestsWithImages = jest.fn();
let mockRefocus: () => void = () => {};

jest.mock('@app/core', () => ({
  MedicalRecordRepository: { getTestsWithImages: () => mockGetTestsWithImages() },
}));
jest.mock('../../../hooks/useReloadOnRefocus', () => ({
  useReloadOnRefocus: (reload: () => void) => {
    mockRefocus = reload;
  },
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useTestsWithImages } from './useTestsWithImages';

let images: ReturnType<typeof useTestsWithImages>;
const Probe = ({ isEnabled = true }: { isEnabled?: boolean }) => {
  images = useTestsWithImages(isEnabled);
  return null;
};

const settle = async (run?: () => unknown) => {
  await act(async () => {
    await run?.();
  });
};

describe('useTestsWithImages', () => {
  beforeEach(() => mockGetTestsWithImages.mockReset());

  it('offers images only on the tests the server names', async () => {
    mockGetTestsWithImages.mockResolvedValue([11, 13]);
    await settle(() => TestRenderer.create(<Probe />));

    expect([11, 12, 13].map(id => images.hasImages(id))).toEqual([true, false, true]);
    expect(images.hasImages(undefined)).toBe(false);
  });

  it('offers none when no test has images, or while the answer is on its way', async () => {
    let answer: (ids: number[]) => void = () => {};
    mockGetTestsWithImages.mockImplementation(() => new Promise(resolve => (answer = resolve)));
    await settle(() => TestRenderer.create(<Probe />));
    expect(images.hasImages(11)).toBe(false);

    await settle(() => answer([]));
    expect(images.hasImages(11)).toBe(false);
  });

  it('keeps the button on every test when the server does not have the route', async () => {
    mockGetTestsWithImages.mockRejectedValue(new Error('404'));
    await settle(() => TestRenderer.create(<Probe />));

    expect(images.hasImages(11)).toBe(true);
  });

  it('keeps the last answer when a later read fails, and takes a new one', async () => {
    mockGetTestsWithImages.mockResolvedValueOnce([11]);
    await settle(() => TestRenderer.create(<Probe />));

    mockGetTestsWithImages.mockRejectedValueOnce(new Error('offline'));
    await settle(() => mockRefocus());
    expect([11, 12].map(id => images.hasImages(id))).toEqual([true, false]);

    mockGetTestsWithImages.mockResolvedValueOnce([11, 12]);
    await settle(() => images.reload());
    expect([11, 12].map(id => images.hasImages(id))).toEqual([true, true]);
  });

  it('lets a slow older read change nothing', async () => {
    const answers: ((ids: number[]) => void)[] = [];
    mockGetTestsWithImages.mockImplementation(() => new Promise(resolve => answers.push(resolve)));
    await settle(() => TestRenderer.create(<Probe />));
    await settle(() => {
      images.reload();
    });
    await settle(() => answers[1]?.([12]));
    await settle(() => answers[0]?.([11]));

    expect([11, 12].map(id => images.hasImages(id))).toEqual([false, true]);
  });

  it('asks nothing on the pathology page', async () => {
    await settle(() => TestRenderer.create(<Probe isEnabled={false} />));
    await settle(() => images.reload());

    expect(mockGetTestsWithImages).not.toHaveBeenCalled();
    expect(images.hasImages(11)).toBe(false);
  });
});
