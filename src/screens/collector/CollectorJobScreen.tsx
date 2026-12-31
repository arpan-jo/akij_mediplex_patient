import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { BillsRepository, CollectorJob, formatTaka, readLocation, useStores } from '@app/core';
import { CustomInput, fontFamilies, useAppTheme } from '@app/ui';
import Code128Barcode from '../../components/Code128Barcode';
import { useMonthNames } from '../../hooks/useMonthNames';
import type { CollectorStackParamList } from '../../navigation/CollectorStackNavigator';
import type { MainNavigationProp } from '../../navigation/MainNavigator';
import { bdInstant } from '../patient/homeCollection/labOrderUi';
import { formatRecordTime } from '../patient/reports/reportsUi';
import CollectorButton from './CollectorButton';
import { useCollector } from './CollectorContext';
import CollectorInvoiceCard from './CollectorInvoiceCard';
import CollectorJobFrame from './CollectorJobFrame';
import { CallButton, CardTitle, JobCard, NoteCard, OtpBoxes, PillTone, StatusPill, TubeIcon } from './CollectorJobParts';
import { COLLECTOR_DONE, COLLECTOR_WARN, openLink } from './CollectorJobRow';
import CollectorRouteMap from './CollectorRouteMap';
import { printTubeLabels } from './tubeLabels';
import {
  cashProblem,
  cashRule,
  checklistFor,
  collectorStatusLabel,
  directionsUrl,
  distanceText,
  isWaitingForDesk,
  jobPhase,
  slotText,
  tubeColour,
  tubeSummary,
  uniqueJobs,
  visitDayText,
  whoOf,
} from './collectorUi';
import { useCollectorActions } from './useCollectorActions';
import { useCollectorJobs } from './useCollectorJobs';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** "Starts in 25 min", "The slot has started…" — from the visit's day and slot, in Dhaka time; null without them. */
const countdown = (job: CollectorJob | null, now: number, t: Translate): { text: string; minutes: number } | null => {
  const start = /^(\d{2}:\d{2})/.exec(job?.slot ?? '')?.[1];
  if (!job?.visitDate || !start) return null;
  const at = bdInstant(`${job.visitDate}T${start}:00`);
  if (Number.isNaN(at)) return null;
  const minutes = Math.round((at - now) / 60_000);
  const text =
    minutes <= 0
      ? t('collector.slotStarted')
      : minutes < 60
        ? t('collector.startsInMin', { count: minutes })
        : minutes < 24 * 60
          ? t('collector.startsInHours', { h: Math.floor(minutes / 60), m: minutes % 60 })
          : t('collector.startsInDays', { count: Math.round(minutes / (24 * 60)) });
  return { text, minutes };
};

/** The tube labels at the door are a preview of the printed sticker: white, whatever the theme. */
const LABEL = { paper: '#FFFFFF', edge: '#7A8889', ink: '#14201F', muted: '#55595C' } as const;

/**
 * One visit, as the portal's job screen walks it: before going (who, the tests
 * and their tubes, the cash), on the way (the map), at the door (the patient's
 * code and the checklist), the collection (tubes, cash, remarks), and after it
 * (the bill, the invoice to send, the tube barcodes) — with "Can't collect"
 * until the sample is taken. The job is followed in the day's list every 10 s.
 */
export const CollectorJobScreen = () => {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const months = useMonthNames();
  const navigation = useNavigation<NativeStackNavigationProp<CollectorStackParamList>>();
  const route = useRoute<RouteProp<CollectorStackParamList, 'CollectorJob'>>();
  const orderId = route?.params?.orderId ?? route?.params?.job?.orderId ?? 0;
  const { me, here, setHere, status } = useCollector();
  const { toastStore } = useStores();

  // Where the phone is, once, for the distance and the route — as the portal reads it when the page opens.
  useEffect(() => {
    if (here) return;
    let live = true;
    readLocation(false)
      .then(found => {
        if (live && found?.ok) setHere({ lat: found.lat, lng: found.lng });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const viewModel = useCollectorJobs();
  const actions = useCollectorActions({ onJob: viewModel.replaceJob, onChanged: viewModel.reload });
  const data = viewModel?.data ?? null;
  // The list's copy shows only until this screen has read the day: a job that
  // is then in no list was cancelled or given to someone else — "not found".
  const readAt = viewModel?.readAt ?? null;
  const job: CollectorJob | null = useMemo(
    () =>
      uniqueJobs(data?.jobs, data?.otherDays, data?.toHandOver, data?.history, data?.open).find(
        row => row?.orderId === orderId,
      ) ?? (readAt === null ? route?.params?.job ?? null : null),
    [data, orderId, route?.params?.job, readAt],
  );

  // The desk unlinked this account: collector mode closes.
  useEffect(() => {
    if (status === 'patient') {
      // A reset, not a navigate: the collector screen must not stay behind for Back to find.
      navigation?.getParent?.<MainNavigationProp>()?.reset?.({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'DashboardTab' } }],
      });
    }
  }, [status, navigation]);

  const muted = theme.colors.onSurfaceVariant;
  const ink = theme.colors.onSurface;
  const [doneInk, doneTint] = theme.dark ? COLLECTOR_DONE.dark : COLLECTOR_DONE.light;
  const [warnInk, warnTint] = theme.dark ? COLLECTOR_WARN.dark : COLLECTOR_WARN.light;
  const phase = jobPhase(job);
  const waiting = isWaitingForDesk(job);
  /** This job's step is out (its spinner). */
  const busy = actions.isBusy(undefined, orderId);
  /** Any step is out, from this screen or another: every button waits — one step at a time. */
  const held = actions.isBusy();

  const [otp, setOtp] = useState('');
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  const [cash, setCash] = useState('');
  const [remarks, setRemarks] = useState('');
  const [failing, setFailing] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // The cash starts at the whole amount owed, as on the portal; a new step starts its own inputs afresh.
  const amount = job?.amount ?? 0;
  useEffect(() => {
    setCash(cashRule(job) ? String(amount) : '');
  }, [job?.orderId, phase, amount]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setOtp('');
    setTicked({});
  }, [job?.orderId, phase]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const checklist = useMemo(() => checklistFor(me, job, t), [me, job, t]);
  const allTicked = checklist.every((_, index) => ticked[index]);
  const problem = cashProblem(job, cash);
  const rule = cashRule(job);
  const canVerify = allTicked && (!job?.needsOtp || otp.length >= 4) && !held;
  const canCollect = !held && problem === null;

  const leave = useCallback(() => {
    if (navigation?.canGoBack?.()) navigation.goBack();
  }, [navigation]);

  const sendFail = useCallback(async () => {
    if (!job || !failing?.trim()) return;
    const sent = await actions.fail(job, failing.trim());
    if (sent) leave();
  }, [job, failing, actions, leave]);

  const invoiceUrl = job?.billPublicId ? BillsRepository.getInvoicePdfUrl(job.billPublicId) : '';
  const openInvoice = useCallback(() => {
    if (!invoiceUrl) return;
    navigation.navigate('FileViewer', {
      url: invoiceUrl,
      filename: `CashMemo_${job?.billCode || job?.orderId}.pdf`,
      title: t('collector.invoice'),
      subtitle: [job?.billCode, job?.patientName].filter(Boolean).join(' · '),
      canDownload: true,
      fresh: true,
      typeFromServer: true,
    });
  }, [invoiceUrl, navigation, job, t]);

  const route_ = directionsUrl(job, here);
  const tubeList = job?.tubes ?? [];
  const labelled = tubeList.filter(tube => !!tube?.barcode).length;
  const printLabels = useCallback(async () => {
    const printed = await printTubeLabels(job);
    if (!printed) toastStore.show(t('collector.printFailed'), 'error');
  }, [job, toastStore, t]);
  const tests = job?.tests ?? [];
  const fasting = (job?.fasting ?? []).join('; ');
  const tubes = tubeSummary(job);
  const due = job?.billDue ?? 0;
  // What to take at the door: the cash rule, else what the bill says.
  const paymentText = rule
    ? `${t('collector.cashToCollect')}: ${formatTaka(rule.max)}${
        rule.min !== null ? ` · ${t('collector.minimum', { amount: formatTaka(rule.min), pct: rule.percent ?? 0 })}` : ''
      }`
    : due > 0
      ? `${t('collector.payment')}: ${t('collector.due')} ${formatTaka(due)}`
      : `${t('collector.payment')}: ${t('collector.paid')}`;

  // ── The top: the job and its state; at the door, the patient and a call button ──
  const isDone = !waiting && phase === 4;
  const atDoor = !waiting && (phase === 2 || phase === 3);
  const code = job?.orderCode || route?.params?.job?.orderCode || '';
  const codeTitle = [t('collector.job'), code].filter(Boolean).join(' ');
  const title = atDoor ? job?.patientName || codeTitle : codeTitle;
  const subtitle = !job
    ? ''
    : atDoor
      ? [
          codeTitle,
          phase === 2
            ? job?.arrivedAt
              ? t('collector.arrivedAt', { time: formatRecordTime(job.arrivedAt) })
              : ''
            : job?.needsOtp
              ? t('collector.otpMatched')
              : t('collector.verified'),
        ]
          .filter(Boolean)
          .join(' · ')
      : isDone
        ? ''
        : [
            visitDayText(job?.visitDate, months, { today: t('collector.group.today'), tomorrow: t('collector.group.tomorrow') }),
            slotText(job?.slot),
          ]
            .filter(Boolean)
            .join(' · ');
  const pillTone: PillTone = waiting ? 'warn' : phase === 1 ? 'teal' : 'neutral';
  const headerRight = !job ? null : atDoor ? (
    job?.phone ? (
      <CallButton phone={job.phone} />
    ) : null
  ) : isDone ? null : (
    <StatusPill label={collectorStatusLabel(job, t)} tone={pillTone} />
  );
  const activeStep = !job || waiting || phase === 4 ? null : phase === 0 ? -1 : phase === 1 ? 0 : phase;

  // ── The one main step button ──
  const action: { label: string; icon?: string; onPress: () => void; disabled: boolean } | null =
    !job || waiting
      ? null
      : phase === 0
        ? { label: t('collector.startGo'), onPress: () => actions.start(job), disabled: held }
        : phase === 1
          ? { label: t('collector.arrived'), onPress: () => actions.arrive(job), disabled: held }
          : phase === 2
            ? { label: t('collector.verifyStart'), onPress: () => actions.verify(job, otp), disabled: !canVerify }
            : phase === 3
              ? {
                  label: t('collector.markCollected'),
                  icon: 'test-tube',
                  onPress: () => actions.collect(job, rule ? Number(cash) : null, remarks),
                  disabled: !canCollect,
                }
              : null;
  const clock = phase === 0 && !waiting ? countdown(job, now, t) : null;
  const clockColour = !clock
    ? muted
    : clock.minutes <= 0
      ? theme.colors.error
      : clock.minutes < 60
        ? warnInk
        : theme.colors.onPrimaryContainer;

  const footer = !job ? null : failing !== null && !waiting && phase < 4 ? (
    <>
      <Text style={[styles.footTitle, { color: ink }]}>{t('collector.whyCantCollect')}</Text>
      <CustomInput
        label={t('collector.reason')}
        value={failing}
        onChangeText={text => setFailing(String(text ?? '').slice(0, 300))}
        placeholder={t('collector.failPlaceholder')}
        compact
        autoFocus
      />
      <View style={styles.pair}>
        <CollectorButton
          tone="outline"
          label={t('common.back')}
          onPress={() => setFailing(null)}
          disabled={held}
          style={styles.flex}
        />
        <CollectorButton
          tone="danger"
          label={t('collector.sendBack')}
          onPress={sendFail}
          disabled={held || !failing.trim()}
          loading={actions.isBusy('fail', orderId)}
          style={styles.wide}
        />
      </View>
    </>
  ) : action ? (
    <>
      {clock ? <Text style={[styles.countdown, { color: clockColour }]}>{clock.text}</Text> : null}
      <CollectorButton
        size="lg"
        icon={action.icon}
        label={action.label}
        onPress={action.onPress}
        disabled={action.disabled}
        loading={busy && !actions.isBusy('fail')}
      />
      <CollectorButton
        size="sm"
        tone="textDanger"
        label={t('collector.cantCollect')}
        onPress={() => setFailing('')}
        disabled={held}
      />
    </>
  ) : (
    // Collected, or back with the desk: nothing to do here but go back to the list.
    <CollectorButton size="lg" tone="dark" label={t('collector.goBack')} onPress={leave} />
  );

  // ── The cards ──
  const placeLine = [job?.landmark, job?.zoneName, distanceText(here, job)].filter(Boolean).join(' · ');
  const patientCard = job ? (
    <JobCard style={styles.gapWide}>
      <View style={styles.gapTight}>
        <Text style={[styles.who, { color: ink }]}>{whoOf(job)}</Text>
        {job?.address ? <Text style={[styles.address, { color: ink }]}>{job.address}</Text> : null}
        {placeLine ? <Text style={[styles.meta, { color: muted }]}>{placeLine}</Text> : null}
      </View>
      {phase < 4 && (job?.phone || route_) ? (
        <View style={styles.pair}>
          {job?.phone ? (
            <CollectorButton
              tone="outline"
              icon="phone-outline"
              label={t('collector.call')}
              onPress={() => openLink(`tel:${job.phone}`)}
              style={styles.flex}
            />
          ) : null}
          {route_ ? (
            <CollectorButton
              tone="outline"
              icon="navigation-variant-outline"
              label={t('collector.navigate')}
              onPress={() => openLink(route_)}
              style={styles.flex}
            />
          ) : null}
        </View>
      ) : null}
    </JobCard>
  ) : null;

  const noteCard = job?.note && !isDone ? <NoteCard title={t('collector.patientNote')} text={job.note} /> : null;

  const noTests = <Text style={[styles.meta, { color: muted }]}>{job?.hasPrescription ? t('collector.perPrescription') : '—'}</Text>;

  // Before going: the tests and their tubes — the real tubes exist only after the OTP check.
  const tubesToTake = (
    <JobCard>
      <CardTitle>{t('collector.tubesByTest')}</CardTitle>
      {tubeList.length
        ? tubeList.map((tube, index) => (
            <View key={`take-${tube?.tubeId}-${index}`} style={styles.tubeLine}>
              <TubeIcon colour={tubeColour(tube?.container)} height={30} />
              <View style={styles.flexTight}>
                <Text style={[styles.strong, { color: ink }]}>{tube?.tests || tube?.container || '—'}</Text>
                <Text style={[styles.small, { color: muted }]}>
                  {[tube?.sampleType, tube?.container].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
          ))
        : tests.length
          ? tests.map((name, index) => (
              <View key={`test-${index}-${name}`} style={styles.testRow}>
                <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} />
                <Text style={[styles.strong, styles.flex, { color: ink }]}>{name}</Text>
              </View>
            ))
          : noTests}
      {fasting ? (
        <Text style={[styles.meta, styles.semibold, { color: warnInk }]}>{`${t('collector.fasting')}: ${fasting}`}</Text>
      ) : null}
      {!tubeList.length ? <Text style={[styles.small, { color: muted }]}>{t('collector.tubesAfterOtp')}</Text> : null}
    </JobCard>
  );

  const paymentBeforeGoing = (
    <JobCard style={styles.gapSmall}>
      <CardTitle
        right={
          rule ? (
            <Text style={[styles.amount, { color: ink }]}>{formatTaka(rule.max)}</Text>
          ) : due > 0 ? (
            <Text style={[styles.amount, { color: warnInk }]}>{formatTaka(due)}</Text>
          ) : (
            <Text style={[styles.strong, { color: doneInk }]}>{t('collector.paid')}</Text>
          )
        }
      >
        {rule ? t('collector.cashToCollect') : t('collector.payment')}
      </CardTitle>
      {rule ? (
        <Text style={[styles.meta, { color: muted }]}>
          {[
            t('collector.cash'),
            rule.min !== null ? t('collector.minimum', { amount: formatTaka(rule.min), pct: rule.percent ?? 0 }) : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : due > 0 ? (
        <Text style={[styles.meta, { color: muted }]}>{t('collector.due')}</Text>
      ) : null}
    </JobCard>
  );

  // After going: the tests, fasting, tubes and payment stay in view, as the portal's side panel keeps them.
  const showPayment = !(phase === 3 && rule) && !(isDone && job?.billPublicId);
  const facts = (
    <JobCard style={styles.gapSmall}>
      <CardTitle>
        {`${isDone ? t('collector.tests') : t('collector.testsToCollect')}${tests.length ? ` (${tests.length})` : ''}`}
      </CardTitle>
      {tests.length
        ? tests.map((name, index) => (
            <Text key={`fact-${index}-${name}`} style={[styles.testLine, { color: ink }]}>{`• ${name}`}</Text>
          ))
        : noTests}
      {fasting ? <Text style={[styles.meta, { color: warnInk }]}>{`${t('collector.fasting')}: ${fasting}`}</Text> : null}
      {tubes ? <Text style={[styles.meta, { color: muted }]}>{`${t('collector.tubes')}: ${tubes}`}</Text> : null}
      {showPayment ? <Text style={[styles.meta, { color: muted }]}>{paymentText}</Text> : null}
    </JobCard>
  );

  const doneLine = [
    job?.collectedAt ? t('collector.collectedAt', { time: formatRecordTime(job.collectedAt) }) : '',
    job?.patientName ?? '',
    job?.cashCollected !== null && job?.cashCollected !== undefined
      ? t('collector.cashTaken', { amount: formatTaka(job.cashCollected) })
      : '',
    job?.handoverAt ? t('collector.handedOverShort') : '',
    job?.status && job.status !== 'collected' ? collectorStatusLabel(job, t) : '',
    !job?.billPublicId && job?.billCode ? `${t('collector.bill')} ${job.billCode}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const body = !job ? null : waiting ? (
    <>
      <View style={[styles.notice, { backgroundColor: warnTint }]}>
        <Icon name="account-clock-outline" size={18} color={warnInk} />
        <Text style={[styles.noticeText, { color: warnInk }]}>{t('collector.waitingDeskHint')}</Text>
      </View>
      {patientCard}
      {facts}
      {noteCard}
    </>
  ) : phase === 0 ? (
    <>
      {patientCard}
      {tubesToTake}
      {paymentBeforeGoing}
      {noteCard}
    </>
  ) : phase === 1 ? (
    <>
      <CollectorRouteMap job={job} here={here} mapsUrl={route_} />
      <Text style={[styles.footnote, { color: muted }]}>{t('collector.onWayNote')}</Text>
      {facts}
      {noteCard}
    </>
  ) : phase === 2 ? (
    <>
      {job?.needsOtp ? (
        <JobCard style={styles.otpCard}>
          <View style={styles.gapTight}>
            <Text style={[styles.bigTitle, { color: ink }]}>{t('collector.enterOtp')}</Text>
            <Text style={[styles.meta, { color: muted }]}>{t('collector.otpFromApp')}</Text>
          </View>
          <OtpBoxes value={otp} onChange={setOtp} />
          <Text style={[styles.small, { color: muted }]}>{t('collector.otpHelp')}</Text>
        </JobCard>
      ) : null}
      <JobCard style={styles.checklist}>
        <Text style={[styles.checklistTitle, { color: ink }]}>{t('collector.checklistTitle')}</Text>
        {checklist.map((line, index) => (
          <Pressable
            key={`${index}-${line}`}
            onPress={() => setTicked(previous => ({ ...previous, [index]: !previous[index] }))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!ticked[index] }}
            style={[
              styles.checkRow,
              index < checklist.length - 1 ? [styles.divided, { borderBottomColor: theme.colors.outlineVariant }] : null,
            ]}
          >
            <Icon
              name={ticked[index] ? 'checkbox-marked' : 'checkbox-blank-outline'}
              size={22}
              color={ticked[index] ? theme.colors.onPrimaryContainer : muted}
            />
            <Text style={[styles.checkText, { color: ink }]}>{line}</Text>
          </Pressable>
        ))}
      </JobCard>
      {facts}
      {noteCard}
    </>
  ) : phase === 3 ? (
    <>
      <JobCard>
        <CardTitle>{t('collector.labelCollect')}</CardTitle>
        {tubeList.length ? (
          tubeList.map((tube, index) => (
            <View key={`fill-${tube?.tubeId}-${index}`} style={[styles.tubeBox, { borderColor: theme.colors.outlineVariant }]}>
              <TubeIcon colour={tubeColour(tube?.container)} />
              <View style={styles.flexTight}>
                <Text style={[styles.small, { color: muted }]}>
                  {[t('collector.tubeN', { n: index + 1 }), tube?.container, tube?.sampleType].filter(Boolean).join(' · ')}
                </Text>
                <Text style={[styles.strong, { color: ink }]}>{tube?.tests || '—'}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={[styles.meta, { color: muted }]}>{t('collector.noTubes')}</Text>
        )}
      </JobCard>
      {/* Only for cash taken at the door: a prepaid order has no cash to type. */}
      {rule ? (
        <JobCard style={styles.gapWide}>
          <CardTitle right={<Text style={[styles.meta, { color: muted }]}>{`${t(rule.billed ? 'collector.due' : 'collector.total')} ${formatTaka(rule.max)}`}</Text>}>
            {t('collector.payment')}
          </CardTitle>
          <CustomInput
            label={t('collector.cashCollected', { due: formatTaka(rule.max) })}
            value={cash}
            onChangeText={text => setCash(String(text ?? '').replace(/[^\d.]/g, ''))}
            keyboardType="numeric"
            compact
            inputStyle={styles.cashInput}
          />
          {problem === 'above' ? (
            <Text style={[styles.meta, { color: theme.colors.error }]}>
              {t(rule.billed ? 'collector.moreThanDue' : 'collector.moreThanTotal', { amount: formatTaka(rule.max) })}
            </Text>
          ) : null}
          {/* The minimum only where the branch sets one. */}
          {rule.min !== null ? (
            <Text style={[styles.meta, { color: problem === 'below' ? theme.colors.error : muted }]}>
              {problem === 'below'
                ? t('collector.belowMinimum', { amount: formatTaka(rule.min), pct: rule.percent ?? 0 })
                : t('collector.minimum', { amount: formatTaka(rule.min), pct: rule.percent ?? 0 })}
            </Text>
          ) : null}
        </JobCard>
      ) : null}
      <JobCard>
        <CustomInput
          label={`${t('collector.remarks')} · ${t('collector.optional')}`}
          value={remarks}
          onChangeText={text => setRemarks(String(text ?? '').slice(0, 500))}
          placeholder={t('collector.remarksPlaceholder')}
          compact
        />
      </JobCard>
      <Text style={[styles.footnote, { color: muted }]}>{t('collector.collectNote')}</Text>
      {facts}
      {noteCard}
    </>
  ) : (
    <>
      <View style={[styles.banner, { backgroundColor: doneTint }]}>
        <View style={[styles.bannerIcon, { backgroundColor: doneInk }]}>
          <Icon name="check" size={24} color={doneTint} />
        </View>
        <View style={styles.flexTight}>
          <Text style={[styles.bannerTitle, { color: doneInk }]}>{t('collector.sampleCollected')}</Text>
          {doneLine ? <Text style={[styles.meta, { color: ink }]}>{doneLine}</Text> : null}
        </View>
      </View>
      {job?.billPublicId ? (
        <CollectorInvoiceCard
          job={job}
          invoiceUrl={invoiceUrl}
          smsBusy={actions.isBusy('sms', job?.orderId)}
          disabled={held}
          onSendSms={() => {
            actions.sendSms(job);
          }}
          onViewPdf={openInvoice}
        />
      ) : null}
      {/* Only with tubes, as on the portal: an order without any (a prescription order, tests with no
          container, the desk's verify without OTP) gets no barcodes to wait for. */}
      {tubeList.length > 0 ? (
        <JobCard>
          <CardTitle>{t('collector.tubeLabels')}</CardTitle>
          {labelled > 0 ? (
            tubeList.map((tube, index) =>
              tube?.barcode ? (
                <View key={`label-${tube?.tubeId}-${index}`} style={styles.label}>
                  <View style={styles.labelRow}>
                    <Text numberOfLines={1} style={[styles.labelName, styles.flex]}>
                      {whoOf(job)}
                    </Text>
                    <Text numberOfLines={1} style={[styles.labelText, styles.labelSide]}>
                      {[t('collector.tubeN', { n: index + 1 }), tube?.container].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Code128Barcode value={tube.barcode} height={40} align="center" />
                  <View style={styles.labelRow}>
                    <Text numberOfLines={1} style={[styles.labelText, styles.flex]}>
                      {`${job?.billCode || job?.orderCode}/${tube.barcode}`}
                    </Text>
                    <Text numberOfLines={1} style={[styles.labelText, styles.labelSide]}>
                      {tube?.tests ?? ''}
                    </Text>
                  </View>
                </View>
              ) : null,
            )
          ) : (
            <Text style={[styles.meta, { color: warnInk }]}>{t('collector.noBarcode')}</Text>
          )}
          {labelled > 0 ? (
            <CollectorButton
              tone="outlineTeal"
              icon="printer"
              label={t('collector.printLabels', { count: labelled })}
              onPress={printLabels}
            />
          ) : null}
        </JobCard>
      ) : null}
      {facts}
    </>
  );

  return (
    <CollectorJobFrame
      title={title || t('collector.job')}
      subtitle={subtitle}
      right={headerRight}
      activeStep={activeStep}
      flat={isDone}
      isLoading={!job && !!viewModel?.isLoading}
      isRefreshing={!!viewModel?.isRefreshing}
      error={job ? null : viewModel?.error ?? ''}
      errorFallback={t('collector.jobNotFound')}
      onRetry={viewModel.retry}
      onRefresh={viewModel.refresh}
      footer={footer}
    >
      {body}
    </CollectorJobFrame>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flexTight: {
    flex: 1,
    gap: 2,
  },
  gapTight: {
    gap: 3,
  },
  gapSmall: {
    gap: 6,
  },
  gapWide: {
    gap: 12,
  },
  pair: {
    flexDirection: 'row',
    gap: 8,
  },
  wide: {
    flex: 1.4,
  },
  who: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  address: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  meta: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  small: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  semibold: {
    fontFamily: fontFamilies.semibold,
  },
  strong: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
  },
  amount: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
  },
  bigTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  footnote: {
    fontFamily: fontFamilies.regular,
    fontSize: 12.5,
    lineHeight: 19,
    marginHorizontal: 4,
  },
  testLine: {
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 4,
  },
  tubeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tubeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  otpCard: {
    padding: 16,
    gap: 12,
  },
  checklist: {
    paddingVertical: 8,
    gap: 0,
  },
  checklistTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 4,
  },
  // A 48 dp row to tick.
  checkRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  divided: {
    borderBottomWidth: 1,
  },
  checkText: {
    flex: 1,
    fontFamily: fontFamilies.regular,
    fontSize: 13.5,
  },
  cashInput: {
    fontFamily: fontFamilies.bold,
    fontSize: 18,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 13,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    padding: 14,
  },
  bannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 16,
  },
  label: {
    backgroundColor: LABEL.paper,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: LABEL.edge,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  labelName: {
    fontFamily: fontFamilies.bold,
    fontSize: 12,
    color: LABEL.ink,
  },
  labelText: {
    fontFamily: fontFamilies.regular,
    fontSize: 11.5,
    color: LABEL.muted,
  },
  labelSide: {
    flexShrink: 1,
    maxWidth: '50%',
    textAlign: 'right',
  },
  countdown: {
    fontFamily: fontFamilies.semibold,
    fontSize: 12.5,
    textAlign: 'center',
  },
  footTitle: {
    fontFamily: fontFamilies.bold,
    fontSize: 14,
  },
});

export default CollectorJobScreen;
