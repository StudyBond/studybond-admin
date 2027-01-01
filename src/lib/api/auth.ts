import { apiClient } from "@/lib/api/client";
import type {
  AuthLoginInput,
  AuthLoginResponse,
  AuthMeResponse,
  AuthVerifyOtpInput,
  AuthVerifyOtpResponse,
} from "@/lib/api/types";
import { clearAdminStepUp } from "@/lib/auth/admin-step-up";

export type LoginInput = AuthLoginInput;

export type VerifyOtpInput = AuthVerifyOtpInput;

// A step-up belongs to one sign-in, so signing in or out drops the old one.
export const authApi = {
  login(payload: LoginInput) {
    clearAdminStepUp();
    return apiClient<AuthLoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  verifyOtp(payload: VerifyOtpInput) {
    return apiClient<AuthVerifyOtpResponse>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  me() {
    return apiClient<AuthMeResponse>("/api/auth/me");
  },
  logout() {
    clearAdminStepUp();
    return apiClient<{ message: string }>("/api/auth/logout", {
      method: "POST",
    });
  },
};
