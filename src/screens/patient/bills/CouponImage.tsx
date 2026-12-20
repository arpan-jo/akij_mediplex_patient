import React, { Ref } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';
import { FeedbackCoupon } from '@app/core';
import { fontFamilies } from '@app/ui';
import { code128Width, encodeCode128 } from '../../../components/code128';

/** The saved picture, in pixels. */
const WIDTH = 1080;
const HEIGHT = 1000;
const TOP_HEIGHT = 450;
const MARGIN = 60;
const BARS = { top: 510, height: 220 };
/** Blank modules each side, so a scanner finds where the code starts and ends. */
const QUIET_ZONE = 10;
const MAX_MODULE_PX = 7;
const PNG_TIMEOUT_MS = 8000;

/** On white in both themes: the picture is printed and scanned, not themed. */
const PAPER = '#FFFFFF';
const INK = '#0B1030';
const MUTED = '#4B5168';

/**
 * The barcode's bars as one path, centred, every module a whole number of
 * pixels. '' when CODE 128 cannot carry the code or it is too long for the
 * picture; the code in text is then all there is.
 */
export const couponBarsPath = (code?: string | null): string => {
  const modules = encodeCode128(code) ?? [];
  const total = code128Width(modules);
  const modulePx = Math.min(MAX_MODULE_PX, Math.floor((WIDTH - MARGIN * 2) / (total + QUIET_ZONE * 2)));
  if (!total || modulePx < 1) return '';

  let x = Math.floor((WIDTH - total * modulePx) / 2);
  return modules
    .map((modulesWide, index) => {
      const width = modulesWide * modulePx;
      // Even places are bars, odd places the spaces between them.
      const bar = index % 2 === 0 ? `M${x} ${BARS.top}h${width}v${BARS.height}h-${width}z` : '';
      x += width;
      return bar;
    })
    .join('');
};

/** The drawn picture as a base64 PNG. It fails rather than wait for good when the phone never answers. */
export const couponPngOf = (svg?: Svg | null): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!svg?.toDataURL) {
      reject(new Error('The coupon is not drawn yet'));
      return;
    }
    const timer = setTimeout(() => reject(new Error('The coupon picture took too long')), PNG_TIMEOUT_MS);
    svg.toDataURL(
      base64 => {
        clearTimeout(timer);
        if (base64) resolve(base64.replace(/\s/g, ''));
        else reject(new Error('The coupon picture is empty'));
      },
      { width: WIDTH, height: HEIGHT },
    );
  });

interface LineProps {
  y: number;
  size: number;
  color: string;
  family?: string;
  children: string;
}

/** A centred line; one too long for the picture is written smaller rather than cut. */
const Line = ({ y, size, color, family = fontFamilies.regular, children }: LineProps) => (
  <SvgText
    x={WIDTH / 2}
    y={y}
    textAnchor="middle"
    fontFamily={family}
    // A letter is about 0.6 of its size wide.
    fontSize={Math.min(size, (WIDTH - MARGIN * 2) / (Math.max(1, children?.length ?? 0) * 0.6))}
    fill={color}
  >
    {children}
  </SvgText>
);

/**
 * The coupon as the picture that is saved to the phone. It has to be on screen
 * to be drawn, so it sits there one point wide, behind the download button.
 */
export const CouponImage = ({
  svgRef,
  coupon,
  hospitalName,
  discount,
  validity,
}: {
  svgRef: Ref<Svg>;
  coupon: FeedbackCoupon;
  hospitalName?: string;
  discount: string;
  validity?: string;
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const onTop = theme.colors.onPrimary;
  const bars = couponBarsPath(coupon?.code);

  return (
    <Svg
      ref={svgRef}
      width={1}
      height={1}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={styles.behind}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Rect x={0} y={0} width={WIDTH} height={HEIGHT} fill={PAPER} />
      <Rect x={0} y={0} width={WIDTH} height={TOP_HEIGHT} fill={theme.colors.primary} />
      {hospitalName ? (
        <Line y={100} size={44} color={onTop} family={fontFamilies.bold}>
          {hospitalName}
        </Line>
      ) : null}
      <Line y={175} size={38} color={onTop} family={fontFamilies.semibold}>
        {t('feedback.couponTitle')}
      </Line>
      <Line y={300} size={100} color={onTop} family={fontFamilies.bold}>
        {discount}
      </Line>
      {validity ? (
        <Line y={385} size={38} color={onTop}>
          {validity}
        </Line>
      ) : null}
      {bars ? <Path d={bars} fill="#000000" /> : null}
      <Line y={820} size={72} color={INK} family={fontFamilies.bold}>
        {coupon?.code ?? ''}
      </Line>
      <Line y={905} size={36} color={MUTED}>
        {t('feedback.couponHint')}
      </Line>
    </Svg>
  );
};

const styles = StyleSheet.create({
  behind: {
    position: 'absolute',
    top: 20,
    left: 40,
  },
});

export default CouponImage;
