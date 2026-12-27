import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import RNBlobUtil from 'react-native-blob-util';
import { serverMessageOf } from '../network/serverMessage';
import { getDestinationPath, startDownload, type ActiveDownload } from '../utils/downloader';
import { shareLocalFile } from '../utils/shareFile';

export interface ShareFileConfig {
  /** Where the file is served — fetched when there is no copy on the phone. */
  url?: string | null;
  /** The name the other app sees. */
  filename?: string | null;
  /** A copy already on the phone, shared as it is while it is still there. */
  localPath?: string | null;
  /** The type the server sent that copy as. */
  contentType?: string | null;
}

export interface ShareOutcome {
  /** False too when it was given up: the screen was left, or one is already on its way. */
  hasFailed: boolean;
  /** What the server said about a failure; '' when it said nothing. */
  serverMessage: string;
}

const NOT_FAILED: ShareOutcome = { hasFailed: false, serverMessage: '' };

/** Shares one file through the phone's share list, fetching it first when it has to. Never throws. */
export const useShareFile = () => {
  const [isSharing, setIsSharing] = useState(false);
  const isBusyRef = useRef(false);
  const isMountedRef = useRef(true);
  const isGivenUpRef = useRef(false);
  const taskRef = useRef<ActiveDownload | null>(null);

  /** Gives up the one on its way: the share list must not open over another screen. */
  const cancel = useCallback(() => {
    isGivenUpRef.current = true;
    taskRef.current?.cancel?.();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancel();
    };
  }, [cancel]);

  const share = useCallback(async (config?: ShareFileConfig | null): Promise<ShareOutcome> => {
    const { url, filename, localPath, contentType } = config ?? {};
    // A second press before the first re-render would open the list twice.
    if (isBusyRef.current || (!url && !localPath)) return NOT_FAILED;
    isBusyRef.current = true;
    isGivenUpRef.current = false;
    setIsSharing(true);

    const fetchedName = `share-${Date.now()}`;
    let isFetched = false;
    try {
      let path = localPath ?? '';
      let type = contentType;
      // The phone clears the app's cache when space runs low, so that copy may be gone by now.
      if (path && url && !(await RNBlobUtil.fs.exists(path).catch(() => false))) path = '';
      if (!path) {
        isFetched = true;
        const task = startDownload({ url: url ?? '', filename: fetchedName, destination: 'cache' });
        taskRef.current = task;
        const result = await task.promise;
        path = result?.filePath ?? '';
        type = result?.contentType;
      }
      if (isGivenUpRef.current || AppState?.currentState === 'background') return NOT_FAILED;
      await shareLocalFile(path, filename, type);
      return NOT_FAILED;
    } catch (error: any) {
      if (isGivenUpRef.current) return NOT_FAILED;
      console.log('share file error ==>', error?.message);
      return { hasFailed: true, serverMessage: serverMessageOf(error) };
    } finally {
      taskRef.current = null;
      isBusyRef.current = false;
      // The share list was given its own copy; a half-fetched one goes too.
      if (isFetched) RNBlobUtil.fs.unlink(getDestinationPath(fetchedName, 'cache')).catch(() => {});
      if (isMountedRef.current) setIsSharing(false);
    }
  }, []);

  return { share, cancel, isSharing };
};
