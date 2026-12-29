import apiRequest from '../network/apiRequest';
import { ENDPOINTS } from '../network/endpoints';
import { AppointmentBookingRepository, CreateConsultAppointmentInput } from './AppointmentBookingRepository';

jest.mock('../network/apiRequest', () => ({ __esModule: true, default: jest.fn() }));

const request = apiRequest as jest.MockedFunction<typeof apiRequest>;

const booking: CreateConsultAppointmentInput = {
  doctorId: 7,
  patientRegistrationId: 5,
  accountId: 1,
  branchId: 2,
  officeId: 3,
  userId: 9,
  appointmentDate: '2026-12-30',
  slotId: 11,
  time: '',
  type: 'new_patient',
  reason: '',
  paymentAmount: 500,
};

describe('AppointmentBookingRepository — "How did you hear about us?"', () => {
  beforeEach(() => request.mockReset());

  it("reads what the doctor's branch runs, leaving out a row with no id or name", async () => {
    request.mockResolvedValueOnce([
      { campaignId: 4, campaignName: ' Winter Check-up ' },
      { campaignId: 0, campaignName: 'No id' },
      { campaignId: 5, campaignName: null },
      null,
    ]);

    await expect(AppointmentBookingRepository.getOfferedCampaigns({ accountId: 1, branchId: 2 })).resolves.toEqual([
      { campaignId: 4, campaignName: 'Winter Check-up' },
    ]);
    // A refusal of this optional read must not raise the "session ended" dialog.
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: ENDPOINTS.offeredCampaigns,
        method: 'GET',
        params: { accountId: 1, branchId: 2 },
        quietForbidden: true,
      }),
    );
  });

  it('takes an answer that is not a list as no campaign', async () => {
    request.mockResolvedValueOnce('');
    await expect(AppointmentBookingRepository.getOfferedCampaigns({ accountId: 1, branchId: 2 })).resolves.toEqual([]);
  });

  it('sends the picked campaign with the booking', async () => {
    request.mockResolvedValueOnce({ serialNo: 1 });
    await AppointmentBookingRepository.createAppointment({
      ...booking,
      campaign: { campaignId: 4, campaignName: 'Winter Check-up' },
    });

    expect(request.mock.calls?.[0]?.[0]?.data).toMatchObject({ campaignId: 4, campaignName: 'Winter Check-up' });
  });

  it('sends no campaign field when nothing was picked, as the web does', async () => {
    request.mockResolvedValue({ serialNo: 1 });
    await AppointmentBookingRepository.createAppointment(booking);
    await AppointmentBookingRepository.createAppointment({ ...booking, campaign: null });

    request.mock.calls.forEach(([options]) => {
      expect(options?.data).not.toHaveProperty('campaignId');
      expect(options?.data).not.toHaveProperty('campaignName');
    });
  });
});
