import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApp, getApps, initializeApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

const extra = Constants.expoConfig?.extra ?? {};
const config = {
  apiKey: extra.firebaseApiKey as string | undefined,
  authDomain: extra.firebaseAuthDomain as string | undefined,
  projectId: extra.firebaseProjectId as string | undefined,
  appId: extra.firebaseAppId as string | undefined
};

export const isFirebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
let services: { auth: FirebaseAuth.Auth; database: ReturnType<typeof getFirestore> } | undefined;

export function getFirebaseServices() {
  if (!isFirebaseConfigured) {
    throw Object.assign(new Error("Firebase nao configurado."), { code: "auth/not-configured" });
  }
  if (!services) {
    const app = getApps().length ? getApp() : initializeApp(config);
    let auth: FirebaseAuth.Auth;
    if (Platform.OS === "web") {
      auth = FirebaseAuth.getAuth(app);
    } else {
      // O bundle nativo inclui esta função, ausente nos tipos web do SDK.
      const nativeAuth = FirebaseAuth as typeof FirebaseAuth & {
        getReactNativePersistence: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
      };
      try {
        auth = FirebaseAuth.initializeAuth(app, { persistence: nativeAuth.getReactNativePersistence(AsyncStorage) });
      } catch (error) {
        if ((error as { code?: string }).code !== "auth/already-initialized") {
          throw error;
        }
        auth = FirebaseAuth.getAuth(app);
      }
    }
    services = { auth, database: getFirestore(app) };
  }
  return services;
}

export function requireCloudUser(userId: string) {
  const current = getFirebaseServices();
  if (!userId || current.auth.currentUser?.uid !== userId) {
    throw Object.assign(new Error("Acesso negado."), { code: "permission-denied" });
  }
  return current;
}
