import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { PatientRepository } from '@app/core';
import { useLocationSearch } from './useLocationSearch';

jest.mock('@app/core', () => ({
  LOCATION_MIN_SEARCH: 2,
  PatientRepository: { searchLocations: jest.fn() },
  serverMessageOf: (error: any) => error?.serverMessage ?? '',
}));

const search = PatientRepository.searchLocations as jest.Mock;

let latest: ReturnType<typeof useLocationSearch>;
const Probe = ({ text }: { text: string }) => {
  latest = useLocationSearch(text);
  return null;
};

let tree: TestRenderer.ReactTestRenderer | undefined;
const type = async (text: string, wait = 300) => {
  await act(async () => {
    if (tree) tree.update(<Probe text={text} />);
    else tree = TestRenderer.create(<Probe text={text} />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(wait);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  search.mockReset();
  tree = undefined;
});
afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useLocationSearch', () => {
  it('asks once typing pauses, and not for a single letter', async () => {
    search.mockResolvedValue([{ name: 'Mirpur' }]);
    await type('m');
    await type('mi', 100);
    await type('mirpur');

    expect(search.mock.calls).toEqual([['mirpur']]);
    expect(latest.places).toEqual([{ name: 'Mirpur' }]);
    expect(latest.isSearching).toBe(false);
  });

  it('drops an answer for an older text', async () => {
    let answerOld: (places: any[]) => void = () => {};
    search
      .mockImplementationOnce(() => new Promise(resolve => (answerOld = resolve)))
      .mockResolvedValueOnce([{ name: 'Dhanmondi' }]);
    await type('mirpur');
    await type('dhanmondi');
    await act(async () => answerOld([{ name: 'Mirpur' }]));

    expect(latest.places).toEqual([{ name: 'Dhanmondi' }]);
  });

  it('gives the server’s own words when the search fails', async () => {
    search.mockRejectedValue({ serverMessage: 'Too many requests.' });
    await type('mirpur');

    expect(latest).toMatchObject({ hasFailed: true, error: 'Too many requests.', places: [], isSearching: false });
  });

  it('is empty again once the text is cleared', async () => {
    search.mockResolvedValue([{ name: 'Mirpur' }]);
    await type('mirpur');
    await type('');

    expect(latest).toMatchObject({ canSearch: false, isSearching: false, places: [] });
  });
});
