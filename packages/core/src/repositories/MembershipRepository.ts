/**
 * Hospital membership and its reward points: whether each patient of the login
 * is a member and how many points they have, the bills that gave them, and the
 * public form that makes a membership from a name and a mobile number.
 * Points can only be viewed; there is no API to use them yet.
 */
import { API_URL } from '@env';
import apiRequest from '../network/apiRequest';
import { ENDPOINTS } from '../network/endpoints';
import { toLocalBdMobile } from '../utils/bdPhone';

export interface MembershipPatient {
  patientId: number;
  patientCode: string;
  patientName: string;
  isMember: boolean;
  /** 0 when not a member. */
  points: number;
}

export interface MembershipBill {
  billId: number;
  billCode: string;
  /** 'YYYY-MM-DD'. */
  billDate: string;
  /** Taka, after discount and refund. */
  billAmount: number;
  points: number;
  /** False: cancelled or no longer counts (0 points). */
  isActive: boolean;
}

export interface MembershipForm {
  name: string;
  mobileNumber: string;
  /** 'YYYY-MM-DD'. */
  dateOfBirth?: string;
  gender?: string;
  location?: string;
}

/** The server refuses a longer name or location. */
export const MEMBERSHIP_NAME_MAX = 200;
const LOCATION_MAX = 300;

const toText = (value: any): string => String(value ?? '').trim();
const toNumber = (value: any): number => Number(value ?? 0) || 0;

export const toMembershipPatient = (raw: any): MembershipPatient => ({
  patientId: toNumber(raw?.patientId),
  patientCode: toText(raw?.patientCode),
  patientName: toText(raw?.patientName),
  isMember: raw?.isMember === true,
  points: raw?.isMember === true ? toNumber(raw?.points) : 0,
});

export const toMembershipBill = (raw: any): MembershipBill => ({
  billId: toNumber(raw?.billId),
  billCode: toText(raw?.billCode),
  billDate: toText(raw?.billDate || raw?.billDateTime).slice(0, 10),
  billAmount: toNumber(raw?.billAmount),
  points: toNumber(raw?.points),
  isActive: raw?.isActive !== false,
});

/** The server takes Male, Female or Others; anything else is left out. */
const toGender = (value?: string): string => {
  const text = toText(value).toLowerCase();
  if (text.startsWith('f')) return 'Female';
  if (text.startsWith('m')) return 'Male';
  if (text.startsWith('o')) return 'Others';
  return '';
};

/** Only the fields the server takes, each only when it has a usable value. */
export const toMembershipBody = (form: MembershipForm) => {
  const dateOfBirth = toText(form?.dateOfBirth).slice(0, 10);
  const gender = toGender(form?.gender);
  const location = toText(form?.location).slice(0, LOCATION_MAX);
  return {
    name: toText(form?.name).slice(0, MEMBERSHIP_NAME_MAX),
    mobileNumber: toLocalBdMobile(form?.mobileNumber),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ? { dateOfBirth } : {}),
    ...(gender ? { gender } : {}),
    ...(location ? { location } : {}),
  };
};

export const MembershipRepository = {
  /** `GET /hms/portal/membership` — every patient of the login. A 404 without "Patient not found." means the server has no membership yet. */
  getMembership: async (): Promise<MembershipPatient[]> => {
    const response = await apiRequest<any>({ url: ENDPOINTS.portalMembership, method: 'GET', baseUrl: API_URL });
    if (!Array.isArray(response)) throw new Error('Unexpected membership response');
    return response.map(toMembershipPatient).filter(patient => patient?.patientId > 0);
  },

  /** `GET /hms/portal/membership/history` — one patient's bills that gave points, newest first. */
  getHistory: async (patientId: number): Promise<MembershipBill[]> => {
    const response = await apiRequest<any>({
      url: ENDPOINTS.portalMembershipHistory,
      method: 'GET',
      baseUrl: API_URL,
      params: { patientId },
    });
    if (!Array.isArray(response)) throw new Error('Unexpected membership history response');
    return response.map(toMembershipBill);
  },

  /**
   * `POST /hms/public/website/membership` — saves a real member. Sending the
   * same name and mobile twice is safe. Answers the server's message.
   */
  register: async (form: MembershipForm): Promise<string> => {
    const response = await apiRequest<any>({
      url: ENDPOINTS.publicMembership,
      method: 'POST',
      baseUrl: API_URL,
      data: toMembershipBody(form),
      // `/hms/public/website` is on the backend's `Encryption:ExcludedPaths`: it reads
      // plain JSON only, and answers "Validation failed" to an encrypted body.
      encrypt: false,
      decrypt: false,
    });
    return toText(response?.message);
  },
};

export default MembershipRepository;
