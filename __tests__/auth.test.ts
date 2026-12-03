import * as sdkAuth from "firebase/auth";
import { getDoc, setDoc } from "firebase/firestore";

import { getAccountVerificationStatus, refreshAccountVerification, sendAccountVerificationEmail, getCurrentAuthUser, getUserProfile, sendPasswordResetEmail, signInWithEmail, signUpWithEmail } from "../src/services/auth";
import { getFirebaseServices } from "../src/services/firebase";

jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(), sendPasswordResetEmail: jest.fn(), sendEmailVerification: jest.fn().mockResolvedValue(undefined), reload: jest.fn().mockResolvedValue(undefined),
  signInWithEmailAndPassword: jest.fn(), signOut: jest.fn().mockResolvedValue(undefined)
}));
jest.mock("firebase/firestore", () => ({ doc: jest.fn((...parts) => parts.join("/")), getDoc: jest.fn(), setDoc: jest.fn() }));
jest.mock("../src/services/firebase", () => {
  const services = { auth: { currentUser: null, authStateReady: jest.fn().mockResolvedValue(undefined), languageCode: null }, database: "database" };
  return { isFirebaseConfigured: true, getFirebaseServices: () => services, requireCloudUser: () => services };
});

describe("Firebase authentication", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(getFirebaseServices().auth, { currentUser: null });
  });

  it("signs in using the trimmed email and returns the Firebase UID", async () => {
    (sdkAuth.signInWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: { uid: "uid-1", email: "test@example.com" } });
    await expect(signInWithEmail(" test@example.com ", "password")).resolves.toEqual({ id: "uid-1", email: "test@example.com" });
    expect(sdkAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(getFirebaseServices().auth, "test@example.com", "password");
  });

  it("propagates wrong credentials", async () => {
    const error = { code: "auth/invalid-credential" };
    (sdkAuth.signInWithEmailAndPassword as jest.Mock).mockRejectedValue(error);
    await expect(signInWithEmail("test@example.com", "wrong")).rejects.toBe(error);
  });

  it("creates a private profile and signs out before returning to Login", async () => {
    (sdkAuth.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: { uid: "uid-1" } });
    (setDoc as jest.Mock).mockResolvedValue(undefined);
    await signUpWithEmail({ fullName: "Atleta", email: "test@example.com", password: "password", phone: "0", age: 18, heightCm: 170, weightKg: 70 });
    expect(setDoc).toHaveBeenCalledWith("database/user_profiles/uid-1", expect.objectContaining({ id: "uid-1", fullName: "Atleta" }), { merge: true });
    expect(sdkAuth.signOut).toHaveBeenCalledWith(getFirebaseServices().auth);
  });

  it("does not leave a hidden session if profile creation fails", async () => {
    const error = new Error("Permission denied");
    (sdkAuth.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: { uid: "uid-1" } });
    (setDoc as jest.Mock).mockRejectedValueOnce(error);
    await expect(signUpWithEmail({ fullName: "Atleta", email: "test@example.com", password: "password", phone: "0", age: 18, heightCm: 170, weightKg: 70 })).rejects.toBe(error);
    expect(sdkAuth.signOut).toHaveBeenCalled();
  });

  it("sends password recovery through Firebase's hosted handler", async () => {
    await sendPasswordResetEmail(" test@example.com ");
    expect(sdkAuth.sendPasswordResetEmail).toHaveBeenCalledWith(getFirebaseServices().auth, "test@example.com");
    expect(getFirebaseServices().auth.languageCode).toBe("pt-BR");
  });

  it("waits for persisted auth state before determining the current user", async () => {
    const { auth } = getFirebaseServices();
    Object.assign(auth, { currentUser: { uid: "uid-1", email: "test@example.com" } });
    await expect(getCurrentAuthUser()).resolves.toEqual({ id: "uid-1", email: "test@example.com" });
    expect(auth.authStateReady).toHaveBeenCalled();
    Object.assign(auth, { currentUser: null });
    await expect(getCurrentAuthUser()).resolves.toBeNull();
  });

  it("distinguishes a missing profile from a permission failure", async () => {
    (getDoc as jest.Mock).mockResolvedValueOnce({ exists: () => false });
    await expect(getUserProfile("uid-1")).resolves.toBeNull();
    (getDoc as jest.Mock).mockRejectedValueOnce(new Error("Permission denied"));
    await expect(getUserProfile("uid-1")).rejects.toThrow("Permission denied");
  });
  it("sends verification only for an unverified signed-in account", async () => {
    const { auth } = getFirebaseServices();
    Object.assign(auth, { currentUser: { uid: "uid-1", emailVerified: false } });
    expect(getAccountVerificationStatus()).toBe(false);
    await sendAccountVerificationEmail();
    expect(sdkAuth.sendEmailVerification).toHaveBeenCalledWith(auth.currentUser);
    Object.assign(auth.currentUser!, { emailVerified: true });
    await sendAccountVerificationEmail();
    expect(sdkAuth.sendEmailVerification).toHaveBeenCalledTimes(1);
    await expect(refreshAccountVerification()).resolves.toBe(true);
    expect(sdkAuth.reload).toHaveBeenCalledWith(auth.currentUser);
  });

  it("rejects verification when signed out", async () => {
    await expect(sendAccountVerificationEmail()).rejects.toMatchObject({ code: "auth/requires-recent-login" });
    expect(sdkAuth.sendEmailVerification).not.toHaveBeenCalled();
  });

  it("reports that an account exists when verification sending fails during signup", async () => {
    (sdkAuth.createUserWithEmailAndPassword as jest.Mock).mockResolvedValue({ user: { uid: "uid-1" } });
    (sdkAuth.sendEmailVerification as jest.Mock).mockRejectedValueOnce(new Error("Offline"));
    await expect(signUpWithEmail({ fullName: "User", email: "test@example.com", password: "password", phone: "0", age: 18, heightCm: 170, weightKg: 70 })).rejects.toMatchObject({ code: "auth/verification-email-failed" });
    expect(sdkAuth.signOut).toHaveBeenCalled();
  });

});
