import { withAuthSessionLock, notifySessionChanged } from '../services/authSessionLock';
import { parseApiError } from '../utils/errors';
import { apiClient, refreshAccessToken } from "./axios";
import { ensureCsrfToken } from "./csrf.api";
import { tokenStore } from "../utils/tokenStore";
import { assertAuthResponse, type AuthResponse } from "../types/auth.types";
import type {
  ForgotPasswordRequest,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
} from "../types/auth.types";
import type { User } from "../types/user.types";

const postWithCsrf = <T>(url: string, body?: unknown, onSuccess?: () => void): Promise<T> => withAuthSessionLock(async () => {
  await ensureCsrfToken(true);
  const response = await apiClient.post<T>(url, body, {
    skipAuth: true,
    skipRefresh: true,
  });
  onSuccess?.();
  return response.data;
});

export const authApi = {
  async register(payload: RegisterRequest): Promise<User> {
    const response = await apiClient.post<User>("/auth/register", payload, {
      skipAuth: true,
      skipCsrf: true,
      skipRefresh: true,
    });
    return response.data;
  },

  login: (payload: LoginRequest) => withAuthSessionLock(async (): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>(
      "/auth/login",
      payload,
      {
        skipAuth: true,
        skipCsrf: true,
        skipRefresh: true,
      },
    );
    assertAuthResponse(response.data);
    tokenStore.setSession(response.data.accessToken, response.data.expiresIn, response.data.user);
    notifySessionChanged();
    return response.data;
  }),

  async refresh(): Promise<AuthResponse> {
    return refreshAccessToken();
  },

  logout: () => withAuthSessionLock(async () => {
    await ensureCsrfToken(true);
    await apiClient.post("/auth/logout", null, { skipAuth: true, skipRefresh: true });
    tokenStore.clear("Signed out");
    notifySessionChanged();
  }),

  logoutAll: () => withAuthSessionLock(async () => {
    await ensureCsrfToken(true);
    try {
      await apiClient.post("/auth/logout-all", null, { skipRefresh: true });
    } catch (error) {
      if (parseApiError(error).status === 401) {
        tokenStore.clear("Your session expired. Please sign in again.");
      }
      throw error;
    }
    tokenStore.clear("Signed out of all sessions");
    notifySessionChanged();
  }),

  async verifyEmail(payload: VerifyEmailRequest): Promise<MessageResponse> {
    return postWithCsrf<MessageResponse>("/auth/verify-email", payload);
  },

  async resendVerification(
    payload: ResendVerificationRequest,
  ): Promise<MessageResponse> {
    return postWithCsrf<MessageResponse>("/auth/resend-verification", payload);
  },

  async forgotPassword(
    payload: ForgotPasswordRequest,
  ): Promise<MessageResponse> {
    return postWithCsrf<MessageResponse>("/auth/forgot-password", payload);
  },

  async resetPassword(payload: ResetPasswordRequest): Promise<MessageResponse> {
    return postWithCsrf<MessageResponse>("/auth/reset-password", payload, () => {
      tokenStore.clear("Signed out");
      notifySessionChanged();
    });
  },
};
