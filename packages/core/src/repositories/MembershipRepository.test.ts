import apiRequest from '../network/apiRequest';
import { ENDPOINTS } from '../network/endpoints';
import { MembershipRepository } from './MembershipRepository';

jest.mock('../network/apiRequest', () => ({ __esModule: true, default: jest.fn() }));

const request = apiRequest as jest.MockedFunction<typeof apiRequest>;

describe('MembershipRepository', () => {
  beforeEach(() => request.mockReset());

  it('reads each patient of the login, with no points for one who is not a member', async () => {
    request.mockResolvedValueOnce([
      { patientId: 1201, patientCode: 'REG-0001201', patientName: 'Rahim Uddin', isMember: true, points: 23 },
      { patientId: 1202, patientCode: 'REG-0001202', patientName: null, isMember: false, points: 5 },
      { patientId: 0, patientCode: '', isMember: true },
    ]);

    await expect(MembershipRepository.getMembership()).resolves.toEqual([
      { patientId: 1201, patientCode: 'REG-0001201', patientName: 'Rahim Uddin', isMember: true, points: 23 },
      { patientId: 1202, patientCode: 'REG-0001202', patientName: '', isMember: false, points: 0 },
    ]);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: ENDPOINTS.portalMembership, method: 'GET' }));
  });

  it('fails on an answer that is not a list', async () => {
    request.mockResolvedValueOnce({ message: 'nope' });
    await expect(MembershipRepository.getMembership()).rejects.toThrow();
  });

  it("reads a patient's bills, a cancelled one kept as not active", async () => {
    request.mockResolvedValueOnce([
      { billId: 50112, billCode: '2612260200004', billDate: '2026-12-26', billAmount: 700, points: 0, isActive: false },
      { billId: 50111, billCode: '2612260200003', billDateTime: '2026-12-26T16:40:02', billAmount: 2390, points: 23, isActive: true },
    ]);

    const bills = await MembershipRepository.getHistory(1201);

    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: ENDPOINTS.portalMembershipHistory, params: { patientId: 1201 } }),
    );
    expect(bills.map(bill => [bill.billCode, bill.billDate, bill.points, bill.isActive])).toEqual([
      ['2612260200004', '2026-12-26', 0, false],
      ['2612260200003', '2026-12-26', 23, true],
    ]);
  });

  it('sends only the fields the server takes, the mobile in its local form', async () => {
    request.mockResolvedValueOnce({ message: 'Membership registered.' });

    const message = await MembershipRepository.register({
      name: '  Rahim Uddin ',
      mobileNumber: '+880 1712-345678',
      dateOfBirth: '1990-03-12T00:00:00',
      gender: 'male',
      location: '',
    });

    expect(message).toBe('Membership registered.');
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: ENDPOINTS.publicMembership,
        method: 'POST',
        data: { name: 'Rahim Uddin', mobileNumber: '01712345678', dateOfBirth: '1990-03-12', gender: 'Male' },
        // The website's API reads plain JSON: an encrypted body is refused.
        encrypt: false,
        decrypt: false,
      }),
    );
  });
});
