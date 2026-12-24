import { API_URL } from '@env';
import { getDoctorPhotoUrl, getFileUrl } from './fileUrl';

jest.mock('../store', () => ({ rootStore: {} }));

describe('getDoctorPhotoUrl', () => {
  it("builds the web portal's SME url from the doctor's employee id and account", () => {
    expect(getDoctorPhotoUrl('639333722544369013_photo.png', 23248, 30409)).toBe(
      `${API_URL}/sme/Document/EcomImage?type=doctor&accountId=30409&refId=23248`,
    );
  });

  it('gives nothing when the doctor has no photo, so the card shows initials', () => {
    expect(getDoctorPhotoUrl('', 23248, 30409)).toBe('');
    expect(getDoctorPhotoUrl('  ', 23248, 30409)).toBe('');
    expect(getDoctorPhotoUrl(null, 23248, 30409)).toBe('');
    expect(getDoctorPhotoUrl(undefined, 23248, 30409)).toBe('');
  });

  it('falls back to the stored-blob url when either id is unknown, as the web does', () => {
    expect(getDoctorPhotoUrl('a b.png', 0, 30409)).toBe(getFileUrl('a b.png'));
    expect(getDoctorPhotoUrl('a b.png', 23248, 0)).toBe(getFileUrl('a b.png'));
    expect(getDoctorPhotoUrl('a b.png', null, undefined)).toBe(getFileUrl('a b.png'));
    expect(getDoctorPhotoUrl('https://cdn.example/x.png', 23248)).toBe('https://cdn.example/x.png');
  });
});
