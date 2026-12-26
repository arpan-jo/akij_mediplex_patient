import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MEMBERSHIP_NAME_MAX,
  MembershipBill,
  MembershipPatient,
  MembershipRepository,
  isBdMobile,
  serverMessageOf,
  useStores,
} from '@app/core';

/** A 404 without this message: the server has no membership yet. */
const PATIENT_NOT_FOUND = 'patient not found.';

export interface MembershipFormErrors {
  name?: string;
  mobile?: string;
}

/**
 * Membership of the signed-in person only (the list also has their family):
 * a member sees their points and the bills that gave them; otherwise the form
 * to join, filled from their profile.
 */
export const useMembership = () => {
  const { t } = useTranslation();
  const { profileStore, toastStore } = useStores();
  const profile = profileStore?.patientProfileData;

  const [patients, setPatients] = useState<MembershipPatient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  /** Null once read; otherwise the server's words, '' when it sent none. */
  const [error, setError] = useState<string | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);

  const [history, setHistory] = useState<MembershipBill[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [formErrors, setFormErrors] = useState<MembershipFormErrors>({});
  const [isSending, setIsSending] = useState(false);
  /** Patients registered from here this session, while the list may not show them as members yet. */
  const [sentIds, setSentIds] = useState<number[]>([]);

  const load = useCallback(async (mode: 'initial' | 'quiet' | 'refresh' = 'initial') => {
    if (mode === 'initial') setIsLoading(true);
    if (mode === 'refresh') setIsRefreshing(true);
    try {
      setPatients((await MembershipRepository.getMembership()) ?? []);
      setError(null);
      setIsUnavailable(false);
    } catch (e: any) {
      console.log('getMembership error ==>', e?.message);
      if (e?.status === 404 && serverMessageOf(e).toLowerCase() !== PATIENT_NOT_FOUND) {
        setIsUnavailable(true);
      } else if (mode !== 'quiet') {
        setError(serverMessageOf(e));
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load('initial');
  }, [load]);

  // Their own registration; before the profile is read, the first one (the person comes first).
  const selected = useMemo(
    () =>
      patients?.find(
        patient =>
          (!!profile?.registrationId && patient?.patientId === profile?.registrationId) ||
          (!!profile?.patientCode && patient?.patientCode === profile?.patientCode),
      ) ??
      (profile ? null : patients?.[0]) ??
      null,
    [patients, profile],
  );
  const selectedPatientId = selected?.patientId ?? 0;
  const isMember = !!selected?.isMember;

  const loadHistory = useCallback(async (patientId: number) => {
    setIsHistoryLoading(true);
    setHistoryError(false);
    try {
      setHistory((await MembershipRepository.getHistory(patientId)) ?? []);
    } catch (e: any) {
      console.log('getMembershipHistory error ==>', e?.message);
      setHistory([]);
      setHistoryError(true);
    } finally {
      setIsHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    setHistory([]);
    if (selectedPatientId && isMember) loadHistory(selectedPatientId);
  }, [selectedPatientId, isMember, loadHistory]);

  // The form starts from their own name and mobile.
  useEffect(() => {
    setName(profile?.fullName || selected?.patientName || '');
    setMobile(profile?.phone ?? '');
    setFormErrors({});
  }, [selectedPatientId, selected?.patientName, profile?.fullName, profile?.phone]);

  const join = useCallback(async () => {
    if (!selected || isSending) return;
    const trimmed = name.trim();
    const errors: MembershipFormErrors = {};
    if (trimmed.length < 2 || trimmed.length > MEMBERSHIP_NAME_MAX) errors.name = t('membership.nameInvalid');
    if (!isBdMobile(mobile)) errors.mobile = t('membership.mobileInvalid');
    setFormErrors(errors);
    if (errors.name || errors.mobile) return;

    setIsSending(true);
    try {
      await MembershipRepository.register({
        name: trimmed,
        mobileNumber: mobile,
        // Their birth date, gender and area help the hospital find the right record.
        dateOfBirth: profile?.dateOfBirth,
        gender: profile?.gender,
        location: profile?.location || profile?.address,
      });
      setSentIds(ids => [...ids, selected.patientId]);
      toastStore?.show(t('membership.joined'), 'success');
      await load('quiet');
    } catch (e: any) {
      console.log('registerMembership error ==>', e?.message);
      const message = serverMessageOf(e);
      toastStore?.show(
        message || (e?.status === 429 ? t('membership.tooManyTries') : t('membership.joinFailed')),
        'error',
      );
    } finally {
      setIsSending(false);
    }
  }, [selected, isSending, name, mobile, profile, toastStore, t, load]);

  return {
    selected,
    isMember,
    isLoading,
    isRefreshing,
    error,
    isUnavailable,
    retry: () => load('initial'),
    refresh: () => {
      load('refresh');
      if (selectedPatientId && isMember) loadHistory(selectedPatientId);
    },
    history,
    isHistoryLoading,
    historyError,
    retryHistory: () => selectedPatientId && loadHistory(selectedPatientId),
    name,
    setName,
    mobile,
    setMobile,
    formErrors,
    isSending,
    join,
    /** Registered from here, but the list does not show a member yet. */
    isSent: !isMember && sentIds.includes(selectedPatientId),
  };
};

export type MembershipViewModel = ReturnType<typeof useMembership>;
