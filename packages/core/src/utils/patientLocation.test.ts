import {
  LocationSuggestion,
  areaFromSuggestion,
  locationFromSuggestion,
  shortLocation,
} from './patientLocation';

const place = (fields: Partial<LocationSuggestion> = {}): LocationSuggestion => ({
  name: 'মিরপুর ১০',
  displayName: 'মিরপুর ১০, ঢাকা, ঢাকা জেলা, ঢাকা বিভাগ, 1216, বাংলাদেশ',
  type: 'suburb',
  lat: 23.8069,
  lon: 90.3687,
  division: 'ঢাকা বিভাগ',
  district: 'ঢাকা জেলা',
  upazila: '',
  ...fields,
});

describe('areaFromSuggestion', () => {
  it('gives the Division list’s English name and drops the suffixes', () => {
    expect(areaFromSuggestion(place({ upazila: 'সাভার উপজেলা' }))).toEqual({
      division: 'Dhaka',
      district: 'ঢাকা',
      upazila: 'সাভার',
    });
  });

  it('reads English names and the older spellings', () => {
    expect(areaFromSuggestion(place({ division: 'Chittagong Division' })).division).toBe('Chattogram');
    expect(areaFromSuggestion(place({ division: 'BARISAL' })).division).toBe('Barishal');
  });

  it('knows ময়মনসিংহ however its য় is encoded', () => {
    const oneLetter = 'ম\u09DFমনসিংহ বিভাগ';
    const withDot = 'ম\u09AF\u09BCমনসিংহ বিভাগ';
    expect(areaFromSuggestion(place({ division: oneLetter })).division).toBe('Mymensingh');
    expect(areaFromSuggestion(place({ division: withDot })).division).toBe('Mymensingh');
  });

  it('leaves a division outside the list, and missing parts, blank', () => {
    expect(areaFromSuggestion(place({ division: 'West Bengal', district: '' }))).toEqual({
      division: '',
      district: '',
      upazila: '',
    });
    expect(areaFromSuggestion(null)).toEqual({ division: '', district: '', upazila: '' });
  });
});

describe('shortLocation', () => {
  it('drops the postcode and the country', () => {
    expect(shortLocation('Mirpur 10, Dhaka, 1216, Bangladesh')).toBe('Mirpur 10, Dhaka');
    expect(shortLocation(place().displayName)).toBe('মিরপুর ১০, ঢাকা, ঢাকা জেলা, ঢাকা বিভাগ');
    expect(shortLocation(undefined)).toBe('');
  });
});

describe('locationFromSuggestion', () => {
  it('keeps the place’s name and its pin', () => {
    expect(locationFromSuggestion(place())).toEqual({ location: 'মিরপুর ১০', lat: 23.8069, lon: 90.3687 });
  });

  it('uses the address line for a place with no name', () => {
    expect(locationFromSuggestion(place({ name: ' ', displayName: 'Road 7, Dhaka, 1216' })).location).toBe(
      'Road 7, Dhaka',
    );
  });
});
