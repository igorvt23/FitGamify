import React from "react";
import { Image, View } from "react-native";
import { Avatar } from "../core/community";

/* eslint-disable @typescript-eslint/no-require-imports */
const SOURCES = {
  "m-slim": require("../img/avatars/m-slim.png"),
  "m-slim-glasses": require("../img/avatars/m-slim-glasses.png"),
  "m-broad": require("../img/avatars/m-broad.png"),
  "m-broad-glasses": require("../img/avatars/m-broad-glasses.png"),
  "f-slim": require("../img/avatars/f-slim.png"),
  "f-slim-glasses": require("../img/avatars/f-slim-glasses.png"),
  "f-broad": require("../img/avatars/f-broad.png"),
  "f-broad-glasses": require("../img/avatars/f-broad-glasses.png")
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function MonkeyAvatar({ avatar, stage = 0, size = 140 }: { avatar: Avatar; stage?: 0 | 1 | 2; size?: number }) {
  return <View accessibilityLabel={`Mascote macaco · evolução ${stage + 1}`} accessible style={{ width: size, height: size, overflow: "hidden", alignSelf: "center" }}>
    <Image source={SOURCES[avatar] ?? SOURCES["m-slim"]} style={{ position: "absolute", top: 0, left: -stage * size, width: size * 3, height: size }} resizeMode="stretch" />
  </View>;
}
