import { describe, expect, it, vi } from 'vitest';
import { verifySignupCode, type OtpClient } from '../SignIn';

type Result = Awaited<ReturnType<OtpClient['auth']['verifyOtp']>>;
const clientWith = (...results: Result[]) => {
  const verifyOtp = vi.fn();
  for (const r of results) verifyOtp.mockResolvedValueOnce(r);
  return { client: { auth: { verifyOtp } } as OtpClient, verifyOtp };
};
const session = { access_token: 't' };

describe('verifySignupCode', () => {
  it('returns the session from a successful signup verification', async () => {
    const { client, verifyOtp } = clientWith({ data: { session }, error: null });
    expect(await verifySignupCode(client, 'a@example.com', '12345678')).toEqual({ session, error: null });
    expect(verifyOtp).toHaveBeenCalledTimes(1);
  });

  it('returns the retry session when signup fails and the email retry succeeds', async () => {
    const { client, verifyOtp } = clientWith({ data: { session: null }, error: { message: 'otp_expired' } }, { data: { session }, error: null });
    expect(await verifySignupCode(client, 'a@example.com', '12345678')).toEqual({ session, error: null });
    expect(verifyOtp).toHaveBeenLastCalledWith({ email: 'a@example.com', token: '12345678', type: 'email' });
  });

  it('reports the first error when both calls fail', async () => {
    const { client } = clientWith({ data: null, error: { message: 'otp_expired' } }, { data: null, error: { message: 'other' } });
    expect(await verifySignupCode(client, 'a@example.com', '1')).toEqual({ session: null, error: 'otp_expired' });
  });
});
