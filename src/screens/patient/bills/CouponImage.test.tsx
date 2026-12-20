import { encodeCode128 } from '../../../components/code128';
import { couponBarsPath, couponPngOf } from './CouponImage';

jest.mock('@app/ui', () => ({ fontFamilies: {} }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('couponBarsPath', () => {
  it('draws every bar of the code in whole pixels, centred with room on both sides', () => {
    const code = 'FB7KM2QX';
    const bars = [...couponBarsPath(code).matchAll(/M(\d+) \d+h(\d+)/g)].map(([, x, width]) => ({
      x: Number(x),
      width: Number(width),
    }));
    const modules = encodeCode128(code) ?? [];
    const unit = (bars[0]?.width ?? 0) / (modules[0] ?? 1);

    expect(Number.isInteger(unit)).toBe(true);
    expect(bars.map(bar => bar.width / unit)).toEqual(modules.filter((_, index) => index % 2 === 0));
    // The gaps between the bars are the code's spaces.
    expect(bars.slice(1).map((bar, index) => (bar.x - bars[index].x - bars[index].width) / unit)).toEqual(
      modules.filter((_, index) => index % 2 === 1),
    );
    const last = bars[bars.length - 1];
    expect(bars[0].x).toBeGreaterThanOrEqual(10 * unit);
    expect(1080 - last.x - last.width).toBeGreaterThanOrEqual(10 * unit);
  });

  it('draws nothing for a code a barcode cannot carry', () => {
    expect(couponBarsPath('')).toBe('');
    expect(couponBarsPath(null)).toBe('');
    expect(couponBarsPath('কুপন')).toBe('');
    expect(couponBarsPath('A'.repeat(200))).toBe('');
  });
});

describe('couponPngOf', () => {
  const svgThat = (answer: (done: (base64: string) => void) => void) => ({ toDataURL: jest.fn(answer) } as any);

  it('answers the picture on one line', async () => {
    await expect(couponPngOf(svgThat(done => done('iVBO\nRw0K')))).resolves.toBe('iVBORw0K');
  });

  it('fails when there is no picture', async () => {
    await expect(couponPngOf(null)).rejects.toThrow();
    await expect(couponPngOf(svgThat(done => done('')))).rejects.toThrow();
  });

  it('fails when the phone never answers', async () => {
    jest.useFakeTimers();
    const png = couponPngOf(svgThat(() => {}));
    jest.advanceTimersByTime(8000);
    await expect(png).rejects.toThrow();
    jest.useRealTimers();
  });
});
