const { expo } = require("./app.json");

module.exports = {
  ...expo,
  extra: {
    ...(expo.extra ?? {}),
    eas: {
      ...((expo.extra && expo.extra.eas) ?? {}),
      projectId: "3a7cc4b0-ba85-4c01-9210-764aa44016aa"
    },
    firebaseApiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
    firebaseAuthDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
    firebaseProjectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
    firebaseAppId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? ""
  }
};
