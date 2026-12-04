import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useI18n } from "../i18n";
import { useTheme } from "../theme/useTheme";
import { MuscleGroup } from "../types";
import { MUSCLE_GROUPS } from "../core/muscleTraining";

type MuscleSelectorProps = {
  value: MuscleGroup | null;
  onChange: (muscle: MuscleGroup | null) => void;
  label?: string;
  allowUnselected?: boolean;
};

export function MuscleSelector({ value, onChange, label, allowUnselected = true }: MuscleSelectorProps) {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const options: Array<MuscleGroup | null> = allowUnselected ? [null, ...MUSCLE_GROUPS] : MUSCLE_GROUPS;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.text, fontFamily: typography.body }]}>
        {label ?? t("plans.targetMuscle")}
      </Text>
      <View style={styles.options}>
        {options.map((muscle) => {
          const selected = value === muscle;
          const optionLabel = muscle ? t(`plans.muscles.${muscle}`) : t("plans.noMuscleSelected");
          return (
            <Pressable
              key={muscle ?? "none"}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChange(muscle)}
              style={[
                styles.option,
                { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border }
              ]}
            >
              <Text style={[styles.optionText, { color: selected ? colors.primary : colors.textMuted, fontFamily: typography.body }]}>
                {optionLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 7 },
  label: { fontSize: 12, fontWeight: "700" },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  option: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  optionText: { fontSize: 11, fontWeight: "700" }
});
