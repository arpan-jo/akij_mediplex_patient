import apiRequest from '../network/apiRequest';
import { ENDPOINTS } from '../network/endpoints';
import { PatientProfileForm, PatientRepository } from './PatientRepository';

jest.mock('../network/apiRequest', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('./FileRepository', () => ({ __esModule: true, default: { upload: jest.fn() } }));

const request = apiRequest as jest.MockedFunction<typeof apiRequest>;

const form = (fields: Partial<PatientProfileForm>): PatientProfileForm => ({
  identificationType: 'General ID',
  identificationNumber: '',
  fullName: 'Al Amin',
  dateOfBirth: '1995-01-01',
  phone: '01712345678',
  bloodType: 'B+',
  gender: 'Male',
  division: '',
  district: '',
  upazila: '',
  address: '',
  coName: '',
  coRelationship: '',
  coMobileNumber: '',
  emergencyContact: '',
  emergencyRelationship: '',
  emergencyPhone: '',
  emergencyAddress: '',
  occupation: '',
  nationality: '',
  identityMark: '',
  religion: '',
  email: '',
  ...fields,
});

/** What the first save call sent. */
const sentData = () => (request.mock.calls?.[0]?.[0] as any)?.data;

describe('PatientRepository.saveProfile — mobile numbers', () => {
  beforeEach(() => {
    request.mockReset();
    // The save, then the profile read back.
    request.mockResolvedValueOnce({}).mockResolvedValueOnce({ fullName: 'Al Amin' });
  });

  it('sends the mobile in its local 01XXXXXXXXX form, however it was typed', async () => {
    await PatientRepository.saveProfile(form({ phone: '+880 1712-345678', emergencyPhone: '00880 1812 345678' }));

    expect(request.mock.calls?.[0]?.[0]).toMatchObject({ url: ENDPOINTS.patientRegistration, method: 'POST' });
    expect(sentData()).toMatchObject({ mobileNumber: '01712345678', emergencyMobile: '01812345678' });
  });

  it('leaves a local number as it is, and an empty emergency number out', async () => {
    await PatientRepository.saveProfile(form({ phone: ' 01712345678 ', emergencyPhone: '  ' }));

    expect(sentData()).toMatchObject({ mobileNumber: '01712345678', emergencyMobile: null });
  });
});

describe('PatientRepository.saveProfile — Location', () => {
  /** What the update sent: the stored record is read first, then put back. */
  const putData = () => (request.mock.calls?.[1]?.[0] as any)?.data;

  beforeEach(() => {
    request.mockReset();
    request
      .mockResolvedValueOnce({ patientName: 'Al Amin', location: 'Mirpur 10', locationLat: 23.8, locationLon: 90.3 })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ fullName: 'Al Amin', location: 'Mirpur 10', locationLat: 23.8, locationLon: 90.3 });
  });

  it('is left out when the patient did not change it, so the server keeps it', async () => {
    const saved = await PatientRepository.saveProfile(form({}), 10);

    expect(request.mock.calls?.[1]?.[0]).toMatchObject({ method: 'PUT' });
    expect(Object.keys(putData()).filter(key => key.startsWith('location'))).toEqual([]);
    expect(saved).toMatchObject({ location: 'Mirpur 10', locationLat: 23.8, locationLon: 90.3 });
  });

  it('sends a picked place with its pin', async () => {
    await PatientRepository.saveProfile(form({ location: { location: 'মিরপুর ১০', lat: 23.81, lon: 90.37 } }), 10);

    expect(putData()).toMatchObject({ location: 'মিরপুর ১০', locationLat: 23.81, locationLon: 90.37 });
  });

  it('sends typed text trimmed and within the limit, without a pin', async () => {
    await PatientRepository.saveProfile(
      form({ location: { location: `  ${'a'.repeat(400)} `, lat: null, lon: null } }),
      10,
    );

    expect(putData()).toMatchObject({ location: 'a'.repeat(300), locationLat: null, locationLon: null });
  });

  it('clears it with an empty text, not null — null would keep it', async () => {
    await PatientRepository.saveProfile(form({ location: { location: '', lat: null, lon: null } }), 10);

    expect(putData()).toMatchObject({ location: '', locationLat: null, locationLon: null });
  });
});

describe('PatientRepository.searchLocations', () => {
  beforeEach(() => request.mockReset());

  it('asks with the typed text and drops a place without a pin', async () => {
    request.mockResolvedValueOnce([
      { name: 'মিরপুর ১০', displayName: 'মিরপুর ১০, ঢাকা', type: 'suburb', lat: 23.8, lon: 90.37, division: null },
      { name: 'No pin', displayName: 'No pin', lat: null, lon: null },
    ]);

    const places = await PatientRepository.searchLocations('  mirpur ');

    expect(request.mock.calls?.[0]?.[0]).toMatchObject({
      url: ENDPOINTS.patientLocationSearch,
      method: 'GET',
      params: { q: 'mirpur' },
    });
    expect(places).toEqual([
      {
        name: 'মিরপুর ১০',
        displayName: 'মিরপুর ১০, ঢাকা',
        type: 'suburb',
        lat: 23.8,
        lon: 90.37,
        division: '',
        district: '',
        upazila: '',
      },
    ]);
  });

  it('is empty for an answer that is not a list', async () => {
    request.mockResolvedValueOnce(null);
    expect(await PatientRepository.searchLocations('mirpur')).toEqual([]);
  });
});
