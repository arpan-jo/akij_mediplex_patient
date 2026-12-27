import { NativeModules, Platform, Share } from 'react-native';
import RNBlobUtil from 'react-native-blob-util';
import { getDestinationPath, getMimeType } from './downloader';
import { fileNameForType, mediaTypeOf } from './fileType';

const UNKNOWN_TYPE = 'application/octet-stream';
/** Long enough to read; a Bangla or emoji name this long still fits a file name's 255 bytes. */
const MAX_NAME_LENGTH = 60;

/** The cache folder of the copies handed to other apps, apart from the viewer's own. */
const SHARE_FOLDER = 'shared';

/** How long iOS is given to say it cannot open the list. */
const IOS_OPEN_WAIT = 1000;

/**
 * The name the other app sees: the file's own, without what a path or a link cannot carry, cut
 * when very long, and with the extension of its type when the name has none it can be opened by.
 */
export const shareNameOf = (filename?: string | null, contentType?: string | null): string => {
  const clean = String(filename ?? '')
    .replace(/[\\/:*?"<>|#%]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  const [, base = '', extension = ''] = /^(.*?)(\.[A-Za-z0-9]{1,5})?$/.exec(clean) ?? [];
  // `x.pdf` → `.pdf`; '' for a type with no known extension.
  const typeExtension = fileNameForType('x', contentType).slice(1);
  const keepsOwn =
    !typeExtension ||
    extension.toLowerCase() === typeExtension ||
    (!!extension && getMimeType(clean) !== UNKNOWN_TYPE);
  // By code point, so an emoji is never cut in half.
  const short = Array.from(keepsOwn ? base : clean).slice(0, MAX_NAME_LENGTH).join('').trim();
  return `${short || 'file'}${keepsOwn ? extension : typeExtension}`;
};

/** The media type to offer it as — by its name, else what the server called it. */
export const shareTypeOf = (name: string, contentType?: string | null): string => {
  const byName = getMimeType(name);
  return byName === UNKNOWN_TYPE ? mediaTypeOf(contentType) || UNKNOWN_TYPE : byName;
};

/**
 * Opens the phone's share list on a file already in the app's storage. It is copied under a clean
 * name first, so the other app gets `Report_CBC.pdf` and the viewer's own copy is left alone.
 * Rejects when it cannot be shared.
 */
export const shareLocalFile = async (
  sourcePath: string,
  filename?: string | null,
  contentType?: string | null,
): Promise<void> => {
  const name = shareNameOf(filename, contentType);
  // Rejects when the folder is already there, which is fine.
  await RNBlobUtil.fs.mkdir(getDestinationPath(SHARE_FOLDER, 'cache')).catch(() => {});
  const path = getDestinationPath(`${SHARE_FOLDER}/${name}`, 'cache');
  // iOS does not copy over an existing file.
  await RNBlobUtil.fs.unlink(path).catch(() => {});
  await RNBlobUtil.fs.cp(sourcePath, path);

  if (Platform.OS === 'android') {
    const shareModule = NativeModules?.MediplexShareFile;
    // An install built before the module was added.
    if (typeof shareModule?.share !== 'function') throw new Error('Sharing is not available in this build.');
    await shareModule.share(path, shareTypeOf(name, contentType), name);
    return;
  }
  // iOS answers when the list is closed, and not at all when an app was picked in it and then
  // cancelled: only a failure to open is waited for, or the button would spin for good.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const opened = new Promise<void>(resolve => {
    timer = setTimeout(resolve, IOS_OPEN_WAIT);
  });
  try {
    await Promise.race([Share.share({ url: `file://${encodeURI(path)}`, title: name }), opened]);
  } finally {
    clearTimeout(timer);
  }
};
