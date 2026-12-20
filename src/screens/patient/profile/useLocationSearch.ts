import { useEffect, useState } from 'react';
import { LOCATION_MIN_SEARCH, LocationSuggestion, PatientRepository, serverMessageOf } from '@app/core';

/** As the portal waits before it searches — a word is typed, not each letter sent. */
const SEARCH_DEBOUNCE_MS = 300;

interface SearchResult {
  /** The text these places are for. */
  query: string;
  places: LocationSuggestion[];
  hasFailed: boolean;
  /** The server's words when the search failed; '' when it sent none. */
  error: string;
}

const NO_RESULT: SearchResult = { query: '', places: [], hasFailed: false, error: '' };

/** Places on the map for what is being typed. The last ones stay up while the next are on their way. */
export const useLocationSearch = (text: string) => {
  const [result, setResult] = useState<SearchResult>(NO_RESULT);
  const query = text?.trim() ?? '';
  const canSearch = query.length >= LOCATION_MIN_SEARCH;

  useEffect(() => {
    if (!canSearch) {
      setResult(NO_RESULT);
      return;
    }
    // An answer for an older text, or after the sheet is gone, is dropped.
    let isCurrent = true;
    const timer = setTimeout(async () => {
      try {
        const places = await PatientRepository.searchLocations(query);
        if (isCurrent) setResult({ query, places: places ?? [], hasFailed: false, error: '' });
      } catch (error: any) {
        console.log('searchLocations error ==>', error?.message);
        if (isCurrent) setResult({ query, places: [], hasFailed: true, error: serverMessageOf(error) });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query, canSearch]);

  return {
    canSearch,
    isSearching: canSearch && result?.query !== query,
    places: canSearch ? result?.places ?? [] : [],
    hasFailed: result?.hasFailed ?? false,
    error: result?.error ?? '',
  };
};

export default useLocationSearch;
