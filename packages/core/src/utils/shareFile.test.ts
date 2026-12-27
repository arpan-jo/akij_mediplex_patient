const mockFs = {
  dirs: { CacheDir: '/cache', DocumentDir: '/docs', DownloadDir: '/dl' },
  mkdir: jest.fn(),
  unlink: jest.fn(),
  cp: jest.fn(),
};
jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    get fs() {
      return mockFs;
    },
  },
}));
jest.mock('./fileUrl', () => ({ getFileHeaders: () => undefined }));

import { NativeModules, Platform, Share } from 'react-native';
import { shareLocalFile, shareNameOf, shareTypeOf } from './shareFile';

const realOS = Platform.OS;
const nativeShare = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  // The folder is already there, and there is no older copy to remove.
  mockFs.mkdir.mockRejectedValue(new Error('EEXIST'));
  mockFs.unlink.mockRejectedValue(new Error('ENOENT'));
  mockFs.cp.mockResolvedValue(true);
  nativeShare.mockResolvedValue(true);
  Platform.OS = 'android';
  NativeModules.MediplexShareFile = { share: nativeShare };
});
afterAll(() => {
  Platform.OS = realOS;
  delete NativeModules.MediplexShareFile;
});

describe('shareNameOf', () => {
  it('keeps a good name, Bangla too', () => {
    expect(shareNameOf('Report_CBC_2611230200003.pdf', 'application/pdf')).toBe('Report_CBC_2611230200003.pdf');
    expect(shareNameOf('রক্তের রিপোর্ট.jpg')).toBe('রক্তের রিপোর্ট.jpg');
    expect(shareNameOf('photo.HEIC', 'image/heic')).toBe('photo.HEIC');
    expect(shareNameOf('notes.xyz')).toBe('notes.xyz');
  });

  it('takes out what a path or a link cannot carry', () => {
    expect(shareNameOf('../a/b:c?#%.pdf')).toBe('_a_b_c_.pdf');
    expect(shareNameOf('two\nlines.pdf')).toBe('two lines.pdf');
  });

  it('adds the extension of the type when the name has none it opens by', () => {
    expect(shareNameOf('Dr. Karim', 'application/pdf')).toBe('Dr. Karim.pdf');
    expect(shareNameOf('scan', 'image/jpeg; charset=utf-8')).toBe('scan.jpg');
    expect(shareNameOf('scan', 'application/octet-stream')).toBe('scan');
  });

  it('is never empty and never too long', () => {
    expect(shareNameOf(null)).toBe('file');
    expect(shareNameOf(undefined, 'application/pdf')).toBe('file.pdf');
    expect(shareNameOf('.pdf')).toBe('pdf');
    const long = shareNameOf(`${'রি'.repeat(200)}.pdf`);
    expect(long.endsWith('.pdf')).toBe(true);
    // Its bytes, one `%xx` each once encoded.
    expect(encodeURIComponent(long).replace(/%../g, 'x').length).toBeLessThan(255);
    // An emoji is not cut in half, which would break the iOS link.
    expect(() => encodeURI(shareNameOf(`${'😀'.repeat(200)}.png`))).not.toThrow();
  });
});

it('offers the file as its name says, else as the server called it', () => {
  expect(shareTypeOf('a.pdf', 'image/png')).toBe('application/pdf');
  expect(shareTypeOf('a.heic', 'image/heic')).toBe('image/heic');
  expect(shareTypeOf('a', null)).toBe('application/octet-stream');
});

describe('shareLocalFile', () => {
  it('hands Android a copy under a clean name', async () => {
    await shareLocalFile('/cache/share-1', 'Report_CBC.pdf', 'application/pdf');
    expect(mockFs.cp).toHaveBeenCalledWith('/cache/share-1', '/cache/shared/Report_CBC.pdf');
    expect(nativeShare).toHaveBeenCalledWith('/cache/shared/Report_CBC.pdf', 'application/pdf', 'Report_CBC.pdf');
  });

  it('rejects, not crashes, on an install without the module', async () => {
    delete NativeModules.MediplexShareFile;
    await expect(shareLocalFile('/cache/a', 'a.pdf')).rejects.toThrow('not available');
  });

  it('rejects when the file cannot be copied', async () => {
    mockFs.cp.mockRejectedValue(new Error('gone'));
    await expect(shareLocalFile('/cache/a', 'a.pdf')).rejects.toThrow('gone');
    expect(nativeShare).not.toHaveBeenCalled();
  });

  it("uses React Native's own Share on iOS", async () => {
    Platform.OS = 'ios';
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' } as any);
    await shareLocalFile('/cache/a', 'my report.pdf');
    expect(spy).toHaveBeenCalledWith({ url: 'file:///cache/shared/my%20report.pdf', title: 'my report.pdf' });
    expect(nativeShare).not.toHaveBeenCalled();
  });

  it('does not wait for good when iOS never answers, and still tells a failure', async () => {
    Platform.OS = 'ios';
    const spy = jest.spyOn(Share, 'share').mockReturnValueOnce(new Promise(() => {}) as any);
    await expect(shareLocalFile('/cache/a', 'a.pdf')).resolves.toBeUndefined();
    spy.mockRejectedValueOnce(new Error('cannot open'));
    await expect(shareLocalFile('/cache/a', 'a.pdf')).rejects.toThrow('cannot open');
  });
});
