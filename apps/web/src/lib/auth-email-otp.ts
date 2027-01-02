import { authFormErrorCode } from "./auth-form-request";
import { getAuth } from "./neon-auth";

// Méthodes présentes dans Neon Auth 0.9 mais pas toutes exposées dans ses types.
type OtpApi = {
  verifyEmail(a: { email: string; otp: string }): Promise<{ error?: unknown }>;
  sendVerificationOtp(a: { email: string; type: "email-verification" }): Promise<{ error?: unknown }>;
};

export const otpApi = () => (getAuth() as unknown as { emailOtp: OtpApi }).emailOtp;

export const sendVerificationCode = (email: string) =>
  authFormErrorCode(() => otpApi().sendVerificationOtp({ email, type: "email-verification" }));
