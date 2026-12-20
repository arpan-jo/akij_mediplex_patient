/**
 * The patient's Location, by the portal's rules: a place picked from the map
 * search (with its pin) or an area typed as is (no pin). The search itself is
 * `PatientRepository.searchLocations`.
 */

export interface PatientLocation {
  /** "" clears the saved Location. */
  location: string;
  lat: number | null;
  lon: number | null;
}

/** One place from the map search. Its names come in Bangla or in English. */
export interface LocationSuggestion {
  name: string;
  /** The whole address line, postcode and country included. */
  displayName: string;
  type: string;
  lat: number;
  lon: number;
  division: string;
  district: string;
  upazila: string;
}

/** A picked place's own address parts; '' where the map has none. */
export interface PatientArea {
  division: string;
  district: string;
  upazila: string;
}

/** The server takes no more than this. */
export const LOCATION_MAX_LENGTH = 300;
/** Below this the map is not asked. */
export const LOCATION_MIN_SEARCH = 2;

/** The map's names for a division (Bangla, English, the older spellings) → the Division list's. */
const DIVISION_NAMES: Record<string, string> = Object.fromEntries(
  [
    ['ঢাকা', 'Dhaka'],
    ['চট্টগ্রাম', 'Chattogram'],
    ['রাজশাহী', 'Rajshahi'],
    ['খুলনা', 'Khulna'],
    ['বরিশাল', 'Barishal'],
    ['সিলেট', 'Sylhet'],
    ['রংপুর', 'Rangpur'],
    ['ময়মনসিংহ', 'Mymensingh'],
    ['dhaka', 'Dhaka'],
    ['chattogram', 'Chattogram'],
    ['chittagong', 'Chattogram'],
    ['rajshahi', 'Rajshahi'],
    ['khulna', 'Khulna'],
    ['barishal', 'Barishal'],
    ['barisal', 'Barishal'],
    ['sylhet', 'Sylhet'],
    ['rangpur', 'Rangpur'],
    ['mymensingh', 'Mymensingh'],
    // "য়" is written two ways in Unicode; both sides are put in one form.
  ].map(([key, value]) => [key.normalize('NFC'), value]),
);

const withoutSuffix = (value: string | null | undefined, suffix: RegExp): string =>
  (value ?? '').trim().replace(suffix, '').trim();

/** Division / District / Upazila as the profile form keeps them — "ঢাকা বিভাগ" is "Dhaka". */
export const areaFromSuggestion = (place?: LocationSuggestion | null): PatientArea => {
  const division = withoutSuffix(place?.division, /\s*(বিভাগ|division)$/i);
  return {
    division: DIVISION_NAMES[division.normalize('NFC').toLowerCase()] ?? '',
    district: withoutSuffix(place?.district, /\s*(জেলা|district)$/i),
    upazila: withoutSuffix(place?.upazila, /\s*(উপজেলা|upazila|thana)$/i),
  };
};

/** The address line without its postcode and country. */
export const shortLocation = (displayName?: string | null): string =>
  (displayName ?? '')
    .split(',')
    .map(part => part.trim())
    .filter(part => part && !/^\d+$/.test(part) && !/^(বাংলাদেশ|bangladesh)$/i.test(part))
    .join(', ');

/** What picking a place saves: its name alone, with the pin. */
export const locationFromSuggestion = (place: LocationSuggestion): PatientLocation => ({
  location: place?.name?.trim() || shortLocation(place?.displayName),
  lat: place?.lat ?? null,
  lon: place?.lon ?? null,
});
