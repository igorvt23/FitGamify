import React, { useEffect, useState } from "react";
import { Linking } from "react-native";
import { createStackNavigator } from "@react-navigation/stack";

import { AppTabs } from "./AppTabs";
import { SignUpScreen } from "../screens/SignUpScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { useI18n } from "../i18n";
import { useAppContext } from "../state/AppContext";
import { CommunityScreen } from "../screens/CommunityScreen";
import { parseCommunityInvite } from "../core/community";
import { WeeklyTrainingScreen } from "../screens/WeeklyTrainingScreen";

export type RootStackParamList = {
  Login: undefined;
  MainTabs: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  Community: { room?: string; friend?: string } | undefined;
  WeeklyTraining: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { t } = useI18n();
  const { authUser } = useAppContext();
  const isAuthenticated = Boolean(authUser);
  const [invite, setInvite] = useState<{ room?: string; friend?: string }>({});
  useEffect(() => {
    const receive = (url: string | null) => { if (url) setInvite(parseCommunityInvite(url)); };
    void Linking.getInitialURL().then(receive);
    const listener = Linking.addEventListener("url", (event) => receive(event.url));
    return () => listener.remove();
  }, []);

  return (
    <Stack.Navigator key={`${authUser?.id ?? "guest-stack"}-${invite.room ?? invite.friend ?? ""}`} initialRouteName={isAuthenticated && (invite.room || invite.friend) ? "Community" : undefined} screenOptions={{ headerShown: false }}>
      {isAuthenticated ? (
        <>
          <Stack.Screen name="MainTabs" component={AppTabs} />
          <Stack.Screen name="Community" component={CommunityScreen} initialParams={invite} />
          <Stack.Screen name="WeeklyTraining" component={WeeklyTrainingScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} options={{ title: t("signup.title") }} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: t("forgotPassword.title") }} />
        </>
      )}
    </Stack.Navigator>
  );
}
