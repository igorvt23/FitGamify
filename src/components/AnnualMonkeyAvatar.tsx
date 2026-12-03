import React from "react";
import { Image, ImageSourcePropType, View } from "react-native";
import { normalizeFitnessGoal } from "../core/fitnessGoal";
import { FitnessGoal } from "../types";
import { getAnnualMascotFrameCell } from "../core/annualMascot";

/* eslint-disable @typescript-eslint/no-require-imports */
const SHEETS: Record<FitnessGoal, ImageSourcePropType> = {
  lose: require("../img/annual_mascot/fat-year1.png"),
  gain: require("../img/annual_mascot/skinny-year1.png"),
  maintain: require("../img/annual_mascot/in-shape-year1.png")
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function AnnualMonkeyAvatar({
  goal,
  stage,
  accessibilityLabel,
  size = 130
}: {
  goal: FitnessGoal | string | null | undefined;
  stage: number;
  accessibilityLabel: string;
  size?: number;
}) {
  const { column, row } = getAnnualMascotFrameCell(stage);
  const source = SHEETS[normalizeFitnessGoal(goal)];

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={{ width: size, height: size, overflow: "hidden", alignSelf: "center" }}>
      <Image
        source={source}
        style={{ position: "absolute", width: size * 8, height: size * 7, left: -column * size, top: -row * size }}
        resizeMode="stretch"
      />
    </View>
  );
}
