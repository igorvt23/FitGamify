import { getAuthErrorMessage } from "../src/core/authErrors";

describe("authentication errors", () => {
  it.each([
    ["auth/invalid-credential", "auth.invalidCredentials"],
    ["auth/wrong-password", "auth.invalidCredentials"],
    ["auth/user-not-found", "auth.invalidCredentials"],
    ["auth/network-request-failed", "auth.connectionError"],
    ["auth/weak-password", "auth.weakPassword"],
    ["auth/email-already-in-use", "signup.emailInUse"],
    ["auth/too-many-requests", "auth.tooManyRequests"],
    ["auth/not-configured", "auth.notConfigured"]
  ])("maps %s to a translated message", (code, expected) => {
    expect(getAuthErrorMessage({ code }, (key) => key)).toBe(expected);
  });
  it("does not expose provider URLs or unexpected raw errors", () => {
    expect(getAuthErrorMessage(new Error("sensitive error"), (key) => key)).toBe("settings.authError");
    expect(getAuthErrorMessage(null, (key) => key)).toBe("settings.authError");
  });
});
