import React from "react";
import { Modal, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../theme/useTheme";
import { Button } from "./Button";
import { Card } from "./Card";

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel, busy, onConfirm, onCancel }: Props) {
  const { colors, typography } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => !busy && onCancel()}>
      <View style={styles.overlay}>
        <Card style={styles.dialog}>
          <Text accessibilityRole="header" style={{ color: colors.text, fontFamily: typography.heading, fontSize: 22 }}>{title}</Text>
          <Text style={{ color: colors.textMuted, fontFamily: typography.body, lineHeight: 23 }}>{message}</Text>
          <Button label={confirmLabel} variant="danger" disabled={busy} onPress={onConfirm} />
          <Button label={cancelLabel} variant="secondary" disabled={busy} onPress={onCancel} />
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: "rgba(5,10,25,0.8)" },
  dialog: { width: "100%", maxWidth: 480, padding: 24, gap: 18 }
});
