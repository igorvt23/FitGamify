import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { ArrowLeft, Mail } from "lucide-react-native";

import { RootStackParamList } from "../navigation/RootNavigator";
import { useAppContext } from "../state/AppContext";
import { useI18n } from "../i18n";
import { useTheme } from "../theme/useTheme";
import { getAuthErrorMessage } from "../core/authErrors";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { AuthLayout, getAuthPalette, authWebStyles } from "../components/AuthLayout";

type ForgotPasswordNav = StackNavigationProp<RootStackParamList, "ForgotPassword">;

export function ForgotPasswordScreen() {
  const navigation = useNavigation<ForgotPasswordNav>();
  const { t } = useI18n();
  const { recoverPassword } = useAppContext();
  const { typography, isDark, colors } = useTheme();
  const palette = useMemo(() => ({
    ...(isDark ? darkPalette : lightPalette),
    ...getAuthPalette(colors)
  }), [colors, isDark]);

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (!sent) { return; }
    const timer = setTimeout(() => setSent(false), 60000);
    return () => clearTimeout(timer);
  }, [sent]);
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSend = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage(t("forgotPassword.invalidEmail"));
      setIsSuccess(false);
      return;
    }

    setLoading(true);
    setMessage("");
    setIsSuccess(false);
    try {
      await recoverPassword(email);
      setMessage(t("forgotPassword.success"));
      setIsSuccess(true);
      setSent(true);
    } catch (error) {
      setMessage(getAuthErrorMessage(error, t));
      setIsSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t("forgotPassword.title")}
      subtitle={t("forgotPassword.subtitle")}
      backgroundColor={palette.screen}
      titleColor={palette.title}
      subtitleColor={palette.subtitle}
    >
      <View style={[styles.card, authWebStyles.card, { backgroundColor: palette.cardBg, borderColor: palette.cardBorder, shadowColor: palette.cardShadow }]}>
        <Text style={[styles.label, { color: palette.label, fontFamily: typography.title }]}>{t("forgotPassword.email")}</Text>
        <Input
          placeholder={t("forgotPassword.emailPlaceholder")}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor={palette.placeholder}
          value={email}
          onChangeText={setEmail}
          style={[styles.input, { backgroundColor: palette.inputBg, borderColor: palette.inputBorder, color: palette.label }]}
        />

        <Button
          label={loading ? `${t("forgotPassword.send")}...` : t("forgotPassword.send")}
          onPress={() => void handleSend()}
          disabled={loading || sent}
          style={[styles.button, { backgroundColor: palette.primaryButton, borderColor: palette.primaryButtonBorder }]}
          leftIcon={<Mail size={16} color="#FFFFFF" />}
        />

        <Pressable style={styles.backWrap} onPress={() => navigation.navigate("Login")}>
          <ArrowLeft size={16} color={palette.subtitle} />
          <Text style={[styles.backText, { color: palette.subtitle, fontFamily: typography.title }]}>{t("forgotPassword.backToLogin")}</Text>
        </Pressable>

        {message ? (
          <Text
            style={[
              styles.message,
              isSuccess
                ? { color: palette.successText, borderColor: palette.successBorder, backgroundColor: palette.successBg }
                : { color: palette.errorText, borderColor: palette.errorBorder, backgroundColor: palette.errorBg }
            ]}
          >
            {message}
          </Text>
        ) : null}
      </View>
    </AuthLayout>
  );
}

const lightPalette = {
  screen: "#E5E7EB",
  logoBg: "#F3F4F6",
  title: "#142E57",
  subtitle: "#4E678C",
  cardBg: "#F3F4F6",
  cardBorder: "#CBD5E1",
  cardShadow: "#CBD5E1",
  label: "#183154",
  inputBg: "#DDE2EA",
  inputBorder: "#C8D0DD",
  placeholder: "#8FA1BE",
  primaryButton: "#FF2538",
  primaryButtonBorder: "#BF0F1F",
  successText: "#166534",
  successBorder: "#86EFAC",
  successBg: "#DCFCE7",
  errorText: "#9F1239",
  errorBorder: "#FCA5A5",
  errorBg: "#FFE4E6"
} as const;

const darkPalette = {
  screen: "#0F172A",
  logoBg: "#111827",
  title: "#F8FAFC",
  subtitle: "#AAB8CE",
  cardBg: "#1E293B",
  cardBorder: "#334155",
  cardShadow: "#000000",
  label: "#E2E8F0",
  inputBg: "#334155",
  inputBorder: "#475569",
  placeholder: "#94A3B8",
  primaryButton: "#EF4444",
  primaryButtonBorder: "#B91C1C",
  successText: "#BBF7D0",
  successBorder: "#166534",
  successBg: "#14532D",
  errorText: "#FCA5A5",
  errorBorder: "#7F1D1D",
  errorBg: "#3F1D1D"
} as const;

const styles = StyleSheet.create({
  card: {
    borderWidth: 2,
    borderRadius: 26,
    paddingHorizontal: 16,
    paddingVertical: 20,
    gap: 10,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3
  },
  label: {
    fontSize: 15,
    fontWeight: "900"
  },
  input: {
    borderRadius: 18,
    minHeight: 52,
    fontSize: 15,
    fontWeight: "700"
  },
  button: {
    marginTop: 6,
    minHeight: 54,
    borderRadius: 16
  },
  backWrap: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  backText: {
    fontSize: 16,
    fontWeight: "800"
  },
  message: {
    marginTop: 4,
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: "700"
  }
});
