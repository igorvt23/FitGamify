jest.mock("@react-native-async-storage/async-storage", () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
jest.mock("expo-constants", () => ({ expoConfig: { extra: {
  firebaseApiKey: "test-key", firebaseAuthDomain: "test.firebaseapp.com", firebaseProjectId: "test", firebaseAppId: "test-app"
} } }));
jest.mock("react-native", () => ({ Platform: { OS: "web" } }));
jest.mock("firebase/app", () => ({ getApps: jest.fn().mockReturnValue([]), getApp: jest.fn(), initializeApp: jest.fn().mockReturnValue("app") }));
jest.mock("firebase/auth", () => ({
  getAuth: jest.fn().mockReturnValue({ currentUser: { uid: "owner" } }),
  initializeAuth: jest.fn().mockReturnValue({ currentUser: { uid: "owner" } }),
  getReactNativePersistence: jest.fn().mockReturnValue("persistence")
}));
jest.mock("firebase/firestore", () => ({ getFirestore: jest.fn().mockReturnValue("database") }));

describe("Firebase initialization and ownership", () => {
  beforeEach(() => jest.resetModules());

  it("initializes lazily and reuses the web session", async () => {
    const service = await import("../src/services/firebase");
    const app = await import("firebase/app");
    const auth = await import("firebase/auth");
    expect(app.initializeApp).not.toHaveBeenCalled();
    service.getFirebaseServices();
    service.getFirebaseServices();
    expect(app.initializeApp).toHaveBeenCalledTimes(1);
    expect(auth.getAuth).toHaveBeenCalledWith("app");
    expect(auth.initializeAuth).not.toHaveBeenCalled();
  });

  it("uses persistent storage on native devices", async () => {
    const { Platform } = await import("react-native");
    Object.assign(Platform, { OS: "android" });
    const service = await import("../src/services/firebase");
    const auth = await import("firebase/auth");
    service.getFirebaseServices();
    expect(auth.initializeAuth).toHaveBeenCalledWith("app", { persistence: "persistence" });
  });

  it("does not initialize an app with missing configuration", async () => {
    const constants = await import("expo-constants");
    Object.assign(constants.default.expoConfig!.extra!, { firebaseApiKey: "" });
    const service = await import("../src/services/firebase");
    expect(service.isFirebaseConfigured).toBe(false);
    expect(() => service.getFirebaseServices()).toThrow("nao configurado");
    const app = await import("firebase/app");
    expect(app.initializeApp).not.toHaveBeenCalled();
  });

  it("rejects reads and writes for another UID or an absent session", async () => {
    const service = await import("../src/services/firebase");
    expect(service.requireCloudUser("owner").database).toBe("database");
    expect(() => service.requireCloudUser("other")).toThrow("Acesso negado");
    Object.assign(service.getFirebaseServices().auth, { currentUser: null });
    expect(() => service.requireCloudUser("owner")).toThrow("Acesso negado");
  });
});
