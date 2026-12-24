import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import QRCode from 'react-native-qrcode-svg';
import { PORTAL_URL } from '@env';
import { CollectorJob, formatTaka } from '@app/core';
import { cardOutline, fontFamilies, useAppTheme } from '@app/ui';
import CollectorButton from './CollectorButton';
import { COLLECTOR_DONE, COLLECTOR_WARN, openLink } from './CollectorJobRow';
import { whatsappUrl } from './collectorUi';

/** The bill's report page on the portal — what the QR opens; '' when the portal address is not set. */
export const reportPageUrl = (billPublicId: string | null | undefined): string => {
  const base = String(PORTAL_URL ?? '').trim().replace(/\/+$/, '');
  const id = String(billPublicId ?? '').trim();
  return base && id ? `${base}/report/${encodeURIComponent(id)}` : '';
};

interface CollectorInvoiceCardProps {
  job: CollectorJob;
  invoiceUrl: string;
  smsBusy: boolean;
  disabled: boolean;
  onSendSms: () => void;
  onViewPdf: () => void;
}

/**
 * The invoice at the door, as the portal's card: a QR the patient scans for
 * the report page, what was billed, paid and is due, and the invoice to send
 * by SMS, on WhatsApp with the report link, or open as a PDF.
 */
export const CollectorInvoiceCard = memo<CollectorInvoiceCardProps>(function CollectorInvoiceCard({
  job,
  invoiceUrl,
  smsBusy,
  disabled,
  onSendSms,
  onViewPdf,
}) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const muted = theme.colors.onSurfaceVariant;
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;
  const [warnInk] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const due = job?.billDue ?? 0;
  const report = reportPageUrl(job?.billPublicId);
  const whatsapp = whatsappUrl(job, invoiceUrl, t, report);
  const rows = [
    { key: 'total', label: t('collector.total'), value: formatTaka(job?.billTotal ?? 0), color: theme.colors.onSurface },
    { key: 'paid', label: t('collector.paidSum'), value: formatTaka(job?.billPaid ?? 0), color: theme.colors.onSurface },
    { key: 'due', label: t('collector.due'), value: formatTaka(due), color: due > 0 ? warnInk : doneInk },
  ];

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface }]}>
      <View style={styles.body}>
        {report ? (
          <View style={styles.qr} accessible accessibilityLabel={t('collector.qrLabel')}>
            <QRCode value={report} size={104} quietZone={4} backgroundColor="#FFFFFF" color="#000000" />
          </View>
        ) : null}
        <View style={styles.sums}>
          <Text style={[styles.caption, { color: muted }]}>
            {[t('collector.invoice'), job?.billCode ? `${t('collector.bill')} ${job.billCode}` : ''].filter(Boolean).join(' · ')}
          </Text>
          {rows.map(row => (
            <View key={row.key} style={styles.sumRow}>
              <View style={styles.sumLabel}>
                <Text style={[styles.sumText, { color: theme.colors.onSurface }]}>{row.label}</Text>
                {row.key === 'due' && due <= 0 ? (
                  <View style={[styles.chip, { backgroundColor: doneTint }]}>
                    <Text style={[styles.chipText, { color: doneInk }]}>{t('collector.paid')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.sumText, styles.sumValue, { color: row.color }]}>{row.value}</Text>
            </View>
          ))}
          <Text style={[styles.hint, { color: muted }]}>{t('collector.qrHint')}</Text>
        </View>
      </View>
      {/* Three to a row, as on the design: each label shrinks a little on a 360 dp phone rather than cut short. */}
      <View style={styles.buttons}>
        <CollectorButton
          label={smsBusy ? '' : t('collector.sendSms')}
          accessibilityLabel={smsBusy ? t('collector.sending') : t('collector.sendSms')}
          onPress={onSendSms}
          loading={smsBusy}
          disabled={disabled}
          style={styles.button}
        />
        {whatsapp ? (
          <CollectorButton tone="outline" label={t('collector.whatsapp')} onPress={() => openLink(whatsapp)} style={styles.button} />
        ) : null}
        <CollectorButton tone="outline" label="PDF" onPress={onViewPdf} disabled={!invoiceUrl} style={styles.button} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 14,
    gap: 12,
    ...cardOutline,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  qr: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  sums: {
    flex: 1,
    gap: 4,
  },
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sumLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 6,
  },
  sumText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
  },
  sumValue: {
    fontFamily: fontFamilies.bold,
  },
  chip: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  chipText: {
    fontFamily: fontFamilies.bold,
    fontSize: 11,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    flex: 1,
    paddingHorizontal: 8,
  },
});

export default CollectorInvoiceCard;
