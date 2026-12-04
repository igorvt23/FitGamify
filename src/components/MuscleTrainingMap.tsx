import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { Card } from "./ui/Card";
import { useI18n } from "../i18n";
import { useTheme } from "../theme/useTheme";
import { MuscleGroup } from "../types";
import { getMuscleFillOpacity, MUSCLE_GROUPS } from "../core/muscleTraining";

type MuscleTrainingMapProps = {
  counts: Record<MuscleGroup, number>;
};

export function MuscleTrainingMap({ counts }: MuscleTrainingMapProps) {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const hasTraining = MUSCLE_GROUPS.some((muscle) => counts[muscle] > 0);

  return (
    <Card>
      <Text style={[styles.title, { color: colors.text, fontFamily: typography.title }]}>
        {t("dashboard.musclesWorkedToday")}
      </Text>
      <Text style={[styles.hint, { color: colors.textMuted, fontFamily: typography.body }]}>
        {t("dashboard.muscleMapHint")}
      </Text>

      <View style={styles.figures}>
        <BodyFigure view="front" counts={counts} label={t("dashboard.bodyFront")} />
        <BodyFigure view="back" counts={counts} label={t("dashboard.bodyBack")} />
      </View>

      {!hasTraining ? (
        <Text style={[styles.empty, { color: colors.textMuted, fontFamily: typography.body }]}>
          {t("dashboard.noMusclesWorked")}
        </Text>
      ) : null}

      <View style={styles.legend}>
        {MUSCLE_GROUPS.map((muscle) => {
          const count = counts[muscle];
          return (
            <View key={muscle} style={styles.legendRow}>
              <View style={[styles.swatch, { backgroundColor: count > 0 ? colors.primary : colors.border, opacity: getMuscleFillOpacity(count) }]} />
              <Text style={[styles.legendName, { color: colors.text, fontFamily: typography.body }]}>
                {t(`plans.muscles.${muscle}`)}
              </Text>
              <Text style={[styles.legendCount, { color: count > 0 ? colors.primary : colors.textMuted, fontFamily: typography.title }]}>
                {t("dashboard.sessionCount", { count })}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function BodyFigure({ view, counts, label }: MuscleTrainingMapProps & { view: "front" | "back"; label: string }) {
  const { colors, typography } = useTheme();
  const muscle = (group: MuscleGroup) => ({ fill: colors.primary, fillOpacity: getMuscleFillOpacity(counts[group]) });
  const skin = { fill: colors.surfaceAlt, stroke: colors.border, strokeWidth: 1.5 };
  const line = { stroke: colors.border, strokeWidth: 1.2, strokeLinejoin: "round" as const };

  return (
    <View accessible accessibilityLabel={label} style={styles.figure}>
      <Text style={[styles.figureTitle, { color: colors.textMuted, fontFamily: typography.body }]}>{label}</Text>
      <Svg viewBox="0 0 120 238" width="100%" height={222}>
        <Circle cx="60" cy="16" r="11" {...skin} />
        <Path d="M53 28 L53 38 L67 38 L67 28 M42 39 Q60 35 78 39 L84 49 L77 111 Q60 119 43 111 L36 49 Z" {...skin} />
        <Path d="M39 42 Q31 43 28 51 L18 82 Q15 91 21 94 Q26 96 29 88 L39 63 L45 52 Z" {...skin} />
        <Path d="M81 42 Q89 43 92 51 L102 82 Q105 91 99 94 Q94 96 91 88 L81 63 L75 52 Z" {...skin} />
        <Path d="M44 108 Q60 115 76 108 L75 161 L70 178 L72 225 Q66 230 62 225 L60 178 L58 178 L56 225 Q50 230 44 225 L46 178 L41 161 Z" {...skin} />

        {view === "front" ? (
          <>
            <Ellipse cx="40" cy="48" rx="7" ry="8" {...muscle("shoulders")} />
            <Ellipse cx="80" cy="48" rx="7" ry="8" {...muscle("shoulders")} />
            <Path d="M43 49 Q50 44 59 50 L59 70 Q49 70 43 62 Z" {...muscle("chest")} {...line} />
            <Path d="M77 49 Q70 44 61 50 L61 70 Q71 70 77 62 Z" {...muscle("chest")} {...line} />
            <Path d="M35 57 L28 76 L34 81 L41 63 Z M85 57 L92 76 L86 81 L79 63 Z" {...muscle("biceps")} {...line} />
            <Path d="M27 78 L21 91 L26 96 L34 82 Z M93 78 L99 91 L94 96 L86 82 Z" {...muscle("forearms")} {...line} />
            {[0, 1, 2].map((row) => (
              <React.Fragment key={row}>
                <Rect x="45" y={76 + row * 10} width="12" height="8" rx="3" {...muscle("abs")} />
                <Rect x="63" y={76 + row * 10} width="12" height="8" rx="3" {...muscle("abs")} />
              </React.Fragment>
            ))}
            <Path d="M45 119 Q52 121 58 120 L57 164 L48 169 L43 158 Z M75 119 Q68 121 62 120 L63 164 L72 169 L77 158 Z" {...muscle("quadriceps")} {...line} />
            <Path d="M45 181 L56 181 L54 222 Q49 225 45 222 Z M64 181 L75 181 L75 222 Q71 225 66 222 Z" {...muscle("calves")} {...line} />
          </>
        ) : (
          <>
            <Ellipse cx="40" cy="48" rx="7" ry="8" {...muscle("shoulders")} />
            <Ellipse cx="80" cy="48" rx="7" ry="8" {...muscle("shoulders")} />
            <Path d="M43 47 Q50 42 59 48 L58 82 Q51 88 44 81 Z M77 47 Q70 42 61 48 L62 82 Q69 88 76 81 Z" {...muscle("back")} {...line} />
            <Path d="M39 54 L32 74 L37 80 L44 62 Z M81 54 L88 74 L83 80 L76 62 Z" {...muscle("triceps")} {...line} />
            <Path d="M31 78 L22 91 L27 96 L38 82 Z M89 78 L98 91 L93 96 L82 82 Z" {...muscle("forearms")} {...line} />
            <Path d="M44 84 Q60 91 76 84 L75 108 Q60 115 45 108 Z" {...muscle("back")} {...line} />
            <Path d="M45 112 Q52 116 59 112 L59 130 Q51 134 45 128 Z M75 112 Q68 116 61 112 L61 130 Q69 134 75 128 Z" {...muscle("glutes")} {...line} />
            <Path d="M46 133 L58 132 L56 170 L48 174 L43 160 Z M74 133 L62 132 L64 170 L72 174 L77 160 Z" {...muscle("hamstrings")} {...line} />
            <Path d="M45 181 L56 181 L54 222 Q49 225 45 222 Z M64 181 L75 181 L75 222 Q71 225 66 222 Z" {...muscle("calves")} {...line} />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "800" },
  hint: { fontSize: 12, marginTop: 4 },
  figures: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 10 },
  figure: { flex: 1, alignItems: "center", minWidth: 0 },
  figureTitle: { fontSize: 11, fontWeight: "700" },
  empty: { fontSize: 12, textAlign: "center", marginBottom: 12 },
  legend: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginTop: 12 },
  legendRow: { width: "48%", flexDirection: "row", alignItems: "center", gap: 7 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, fontSize: 11 },
  legendCount: { fontSize: 11 }
});
