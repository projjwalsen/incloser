export type Gender = "male" | "female";

export type Language =
  | "bengali"
  | "hindi"
  | "gujarati"
  | "kannada"
  | "tamil"
  | "malayalam";

export type AuthStackParamList = {
  // Auth
  Welcome: undefined;
  Phone: undefined;
  Otp: { phone: string };
  Gender: undefined;

  /* =====================
     MALE ONBOARDING FLOW
     ===================== */
  CreateProfile: undefined;
  SelectAvatar: { from?: "createProfile" | "other" } | undefined;
  SelectLanguage: undefined;

  /* =====================
     MALE HOME (after onboarding)
     ===================== */
  MaleHome: undefined;
  MaleWalletTopUp: undefined;
  HelpSafety: undefined;
  ReportSafetyConcern: {
    reportedUserId?: string;
    reportedUserLabel?: string;
    reportedContentId?: string;
    reportedContentType?: string;
  };

  /* =====================
     VOICE / VIDEO CALLS (Agora)
     ===================== */
  MaleOutgoingCall: {
    sessionId: string;
    calleeName: string;
    calleeAvatar?: number;
    callerAvatar?: number;
    callType: "voice" | "video";
    modelUserId: string;
    calleeSupportsVideo?: boolean;
  };
  FemaleIncomingCall: {
    sessionId: string;
    channelName: string;
    callerName: string;
    callerAvatarId: string | null;
    callType: "voice" | "video";
  };
  ActiveCall: {
    sessionId: string;
    channelName: string;
    callType: "voice" | "video";
    role: "caller" | "receiver";
    remoteName: string;
    remoteAvatar?: number;
    localAvatar?: number;
    enableVideo?: boolean;
    remoteUserId?: string;
    remoteSupportsVideo?: boolean;
  };
  VideoCallPrep: {
    sessionId: string;
    channelName: string;
    callType: "video";
    role: "caller" | "receiver";
    remoteName: string;
    remoteAvatar: number;
    localAvatar?: number;
  };

  /* =====================
     TEXT CHAT
     ===================== */
  MaleOutgoingChat: {
    sessionId: string;
    peerName: string;
    peerAvatar?: number;
    callerAvatar?: number;
    modelUserId: string;
  };
  FemaleIncomingChat: {
    sessionId: string;
    callerName: string;
    callerAvatarId: string | null;
  };
  ActiveChat: {
    sessionId: string;
    role: "caller" | "receiver";
    remoteName: string;
    remoteAvatar?: number;
    localAvatar?: number;
    remoteUserId?: string;
  };

  /* =====================
     FEMALE / MODEL HOME
     ===================== */
  FemaleHome: undefined;
  FemaleCallActive: undefined;
  FemaleChatActive: undefined;

  /* =======================
     FEMALE ONBOARDING FLOW
     ======================= */
  FemaleCreateProfile: undefined;
  FemaleSelectAvatar: { from?: "femaleCreateProfile" } | undefined;
  SelectSecondaryLanguage: undefined;

  AudioVerificationRecord: undefined;
  AudioVerificationSubmit: {
    audioUri: string;
    durationSec: number;
  };

  // Temporary / next phase
  NextStepPlaceholder: undefined;
};
