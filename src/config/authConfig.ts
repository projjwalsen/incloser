import Constants from "expo-constants";

type ExtraConfig = {
  authApiBaseUrl?: string;
  authSendOtpPath?: string;
  authVerifyOtpPath?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExtraConfig;

export const authConfig = {
  baseUrl: extra.authApiBaseUrl ?? "",
  sendOtpPath: extra.authSendOtpPath ?? "/auth/send-otp",
  verifyOtpPath: extra.authVerifyOtpPath ?? "/auth/verify-otp",
};

