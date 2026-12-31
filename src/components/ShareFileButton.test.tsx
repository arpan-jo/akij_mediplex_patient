const mockShare = jest.fn();
const mockCancel = jest.fn();
const mockShow = jest.fn();
let mockBlur: (() => void) | undefined;
jest.mock('@app/core', () => ({
  useShareFile: () => ({ share: mockShare, cancel: mockCancel, isSharing: false }),
  useStores: () => ({ toastStore: { show: mockShow } }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => () => void) => {
    mockBlur = effect();
  },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-paper', () => ({
  ActivityIndicator: () => null,
  useTheme: () => ({ colors: { primaryContainer: '#fff', onPrimaryContainer: '#000' } }),
}));
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => () => null);

import React from 'react';
import TestRenderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { ShareFileButton } from './ShareFileButton';

let tree: ReactTestRenderer;
beforeEach(async () => {
  jest.clearAllMocks();
  await act(async () => {
    tree = TestRenderer.create(<ShareFileButton url="https://x/1.pdf" filename="A.pdf" />);
  });
});
const press = () =>
  act(async () => {
    const [button] = tree.root.findAll(
      node => node.props?.accessibilityLabel === 'fileViewer.share' && typeof node.props?.onPress === 'function',
    );
    await button.props.onPress();
  });

it("shows the server's words on a failure, ours when it sent none, and nothing otherwise", async () => {
  mockShare.mockResolvedValueOnce({ hasFailed: false, serverMessage: '' });
  await press();
  expect(mockShow).not.toHaveBeenCalled();
  mockShare.mockResolvedValueOnce({ hasFailed: true, serverMessage: 'File not found.' });
  await press();
  mockShare.mockResolvedValueOnce({ hasFailed: true, serverMessage: '' });
  await press();
  expect(mockShow.mock.calls).toEqual([
    ['File not found.', 'error'],
    ['fileViewer.shareFailed', 'error'],
  ]);
});

it('gives the share up when another tab is opened', () => {
  expect(mockCancel).not.toHaveBeenCalled();
  mockBlur?.();
  expect(mockCancel).toHaveBeenCalledTimes(1);
});
