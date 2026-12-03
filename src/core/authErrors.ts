export function getAuthErrorMessage(error: unknown, t: (key: string) => string): string {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case "auth/verification-email-failed":
      return t("auth.verificationFailed");
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/user-disabled":
      return t("auth.invalidCredentials");
    case "auth/invalid-email":
      return t("forgotPassword.invalidEmail");
    case "auth/email-already-in-use":
      return t("signup.emailInUse");
    case "auth/weak-password":
      return t("auth.weakPassword");
    case "auth/network-request-failed":
    case "unavailable":
      return t("auth.connectionError");
    case "auth/too-many-requests":
      return t("auth.tooManyRequests");
    case "auth/not-configured":
    case "auth/invalid-api-key":
    case "auth/operation-not-allowed":
      return t("auth.notConfigured");
    default:
      return t("settings.authError");
  }
}
