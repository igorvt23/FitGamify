import { createUserWithEmailAndPassword, reload, sendEmailVerification, sendPasswordResetEmail as sendResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { AuthUser, CloudUserProfile, SignUpInput } from "../types";
import { getFirebaseServices, isFirebaseConfigured, requireCloudUser } from "./firebase";

export async function signUpWithEmail(input: SignUpInput): Promise<void> {
  const { auth } = getFirebaseServices();
  const { user } = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
  try {
    await upsertUserProfile(user.uid, {
      fullName: input.fullName,
      email: input.email.trim(),
      phone: input.phone,
      age: input.age,
      heightCm: input.heightCm,
      weightKg: input.weightKg
    });
    auth.languageCode = "pt-BR";
    try {
      await sendEmailVerification(user);
    } catch {
      throw Object.assign(new Error("Conta criada, mas o e-mail de confirmacao nao foi enviado."), { code: "auth/verification-email-failed" });
    }
  } finally {
    // O cadastro volta para Login; não deve manter uma sessão oculta no SDK.
    await signOut(auth);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const { auth } = getFirebaseServices();
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (!user.email) {
    throw new Error("Falha no login.");
  }
  return { id: user.uid, email: user.email };
}

export async function signOutCloud() {
  if (isFirebaseConfigured) {
    await signOut(getFirebaseServices().auth);
  }
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const { auth } = getFirebaseServices();
  auth.languageCode = "pt-BR";
  // O link usa a tela de redefinição hospedada pelo Firebase, também no celular.
  await sendResetEmail(auth, email.trim());
}

export function getAccountVerificationStatus(): boolean {
  return isFirebaseConfigured && getFirebaseServices().auth.currentUser?.emailVerified === true;
}

export async function sendAccountVerificationEmail(): Promise<void> {
  const { auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user) {
    throw Object.assign(new Error("Entre na sua conta."), { code: "auth/requires-recent-login" });
  }
  if (!user.emailVerified) {
    auth.languageCode = "pt-BR";
    await sendEmailVerification(user);
  }
}

export async function refreshAccountVerification(): Promise<boolean> {
  const user = getFirebaseServices().auth.currentUser;
  if (!user) { return false; }
  await reload(user);
  return user.emailVerified;
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  if (!isFirebaseConfigured) {
    return null;
  }
  const { auth } = getFirebaseServices();
  await auth.authStateReady();
  const user = auth.currentUser;
  return user?.email ? { id: user.uid, email: user.email } : null;
}

export async function upsertUserProfile(userId: string, data: Omit<CloudUserProfile, "id" | "updatedAtIso">): Promise<void> {
  const { database } = requireCloudUser(userId);
  await setDoc(doc(database, "user_profiles", userId), {
    ...data,
    id: userId,
    updatedAtIso: new Date().toISOString()
  }, { merge: true });
}

export async function getUserProfile(userId: string): Promise<CloudUserProfile | null> {
  const { database } = requireCloudUser(userId);
  const snapshot = await getDoc(doc(database, "user_profiles", userId));
  return snapshot.exists() ? { ...snapshot.data(), id: userId } as CloudUserProfile : null;
}
