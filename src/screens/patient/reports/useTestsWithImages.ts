import { useCallback, useEffect, useRef, useState } from 'react';
import { MedicalRecordRepository } from '@app/core';
import { useReloadOnRefocus } from '../../../hooks/useReloadOnRefocus';

/**
 * Which radiology tests have images, so the images button shows only on those,
 * as on the portal. Read apart from the test list: a slow PACS never holds the
 * list up, the button only comes a little later.
 */
export const useTestsWithImages = (isEnabled: boolean) => {
  /** Undefined until the first answer; null when it failed — a server without this route yet. */
  const [billRowIds, setBillRowIds] = useState<number[] | null | undefined>(undefined);
  /** Only the newest read may change the answer. */
  const readRef = useRef(0);

  const load = useCallback(async () => {
    if (!isEnabled) return;
    const read = ++readRef.current;
    try {
      const ids = await MedicalRecordRepository.getTestsWithImages();
      if (read === readRef.current) setBillRowIds(ids ?? []);
    } catch (e: any) {
      console.log('getTestsWithImages error ==>', e?.message);
      // What an earlier read said still stands.
      if (read === readRef.current) setBillRowIds(prev => prev ?? null);
    }
  }, [isEnabled]);

  useEffect(() => {
    load();
    return () => {
      // Whatever is still on its way belongs to a page that is gone.
      readRef.current += 1;
    };
  }, [load]);

  // Images that reached the PACS while the app was away show on return.
  useReloadOnRefocus(load);

  /** Not known (the read failed) counts as yes: the viewer itself says when there are none. */
  const hasImages = useCallback(
    (billRowId?: number | null): boolean =>
      billRowIds === null || Boolean(billRowId && billRowIds?.includes(billRowId)),
    [billRowIds],
  );

  return { hasImages, reload: load };
};
