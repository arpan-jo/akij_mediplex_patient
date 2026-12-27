const mockShareLocalFile = jest.fn();
const mockStartDownload = jest.fn();
const mockUnlink = jest.fn();
const mockExists = jest.fn();
jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      unlink: (...args: unknown[]) => mockUnlink(...args),
      exists: (...args: unknown[]) => mockExists(...args),
    },
  },
}));
jest.mock('../utils/downloader', () => ({
  startDownload: (...args: unknown[]) => mockStartDownload(...args),
  getDestinationPath: (name: string) => `/cache/${name}`,
}));
jest.mock('../utils/shareFile', () => ({ shareLocalFile: (...args: unknown[]) => mockShareLocalFile(...args) }));

import React from 'react';
import TestRenderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { useShareFile } from './useShareFile';

let hook: ReturnType<typeof useShareFile>;
let tree: ReactTestRenderer;
const Probe = () => {
  hook = useShareFile();
  return null;
};
const cancel = jest.fn();

beforeEach(async () => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  mockUnlink.mockResolvedValue(true);
  mockExists.mockResolvedValue(true);
  mockShareLocalFile.mockResolvedValue(undefined);
  mockStartDownload.mockReturnValue({
    promise: Promise.resolve({ filePath: '/cache/share-1', contentType: 'application/pdf' }),
    cancel,
  });
  await act(async () => {
    tree = TestRenderer.create(<Probe />);
  });
});
afterEach(() => jest.restoreAllMocks());

const press = async (config?: Parameters<typeof hook.share>[0]) => {
  let outcome: unknown;
  await act(async () => {
    outcome = await hook.share(config);
  });
  return outcome;
};

it('fetches, shares, and clears its own fetched copy', async () => {
  expect(await press({ url: 'https://x/1.pdf', filename: 'A.pdf' })).toEqual({ hasFailed: false, serverMessage: '' });
  expect(mockShareLocalFile).toHaveBeenCalledWith('/cache/share-1', 'A.pdf', 'application/pdf');
  expect(mockUnlink).toHaveBeenCalledTimes(1);
  expect(hook.isSharing).toBe(false);
});

it('shares a copy already on the phone without fetching or removing it', async () => {
  await press({ url: 'https://x/1.pdf', filename: 'A.jpg', localPath: '/cache/A.pdf', contentType: 'image/jpeg' });
  expect(mockStartDownload).not.toHaveBeenCalled();
  expect(mockShareLocalFile).toHaveBeenCalledWith('/cache/A.pdf', 'A.jpg', 'image/jpeg');
  expect(mockUnlink).not.toHaveBeenCalled();
});

it('fetches again when the copy on the phone is gone', async () => {
  const config = { url: 'https://x/1.pdf', filename: 'A.pdf', localPath: '/cache/A.pdf' };
  mockExists.mockResolvedValueOnce(false);
  expect(await press(config)).toEqual({ hasFailed: false, serverMessage: '' });
  mockExists.mockRejectedValueOnce(new Error('cannot look'));
  await press(config);
  expect(mockShareLocalFile.mock.calls.map(([path]) => path)).toEqual(['/cache/share-1', '/cache/share-1']);
  expect(mockUnlink).toHaveBeenCalledTimes(2);
});

it("answers with the server's words when the fetch fails, and can be pressed again", async () => {
  const failure = Object.assign(new Error('status 404'), { data: { message: 'File not found.' } });
  mockStartDownload.mockReturnValueOnce({ promise: Promise.reject(failure), cancel });
  expect(await press({ url: 'https://x/1.pdf' })).toEqual({ hasFailed: true, serverMessage: 'File not found.' });
  expect(hook.isSharing).toBe(false);
  expect(await press({ url: 'https://x/1.pdf' })).toEqual({ hasFailed: false, serverMessage: '' });
});

it('answers a failure without words when the phone cannot share', async () => {
  mockShareLocalFile.mockRejectedValueOnce(new Error('no module'));
  expect(await press({ url: 'https://x/1.pdf' })).toEqual({ hasFailed: true, serverMessage: '' });
});

it('does nothing with nothing to share', async () => {
  await press();
  await press(null);
  await press({ url: '', filename: 'A.pdf' });
  expect(mockStartDownload).not.toHaveBeenCalled();
  expect(mockShareLocalFile).not.toHaveBeenCalled();
});

it('opens the list once for two quick presses', async () => {
  await act(async () => {
    await Promise.all([hook.share({ url: 'https://x/1.pdf' }), hook.share({ url: 'https://x/1.pdf' })]);
  });
  expect(mockShareLocalFile).toHaveBeenCalledTimes(1);
});

it('gives up quietly when told to, and can be pressed again', async () => {
  let fail: (error: Error) => void = () => {};
  mockStartDownload.mockReturnValueOnce({ promise: new Promise((_, reject) => (fail = reject)), cancel });
  let pending: Promise<unknown> = Promise.resolve();
  await act(async () => {
    pending = hook.share({ url: 'https://x/1.pdf' });
  });
  await act(async () => {
    hook.cancel();
    fail(new Error('canceled'));
    expect(await pending).toEqual({ hasFailed: false, serverMessage: '' });
  });
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(mockShareLocalFile).not.toHaveBeenCalled();
  expect(hook.isSharing).toBe(false);
  await press({ url: 'https://x/1.pdf' });
  expect(mockShareLocalFile).toHaveBeenCalledTimes(1);
});

it('gives up quietly when the screen is left while it fetches', async () => {
  let finish: (value: unknown) => void = () => {};
  mockStartDownload.mockReturnValue({ promise: new Promise(resolve => (finish = resolve)), cancel });
  let pending: Promise<unknown> = Promise.resolve();
  await act(async () => {
    pending = hook.share({ url: 'https://x/1.pdf' });
  });
  expect(hook.isSharing).toBe(true);
  await act(async () => tree.unmount());
  expect(cancel).toHaveBeenCalled();
  finish({ filePath: '/cache/share-1', contentType: 'application/pdf' });
  expect(await pending).toEqual({ hasFailed: false, serverMessage: '' });
  expect(mockShareLocalFile).not.toHaveBeenCalled();
});
