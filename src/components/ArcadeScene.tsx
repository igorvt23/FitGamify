import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

// Local vector scene: crisp pixel steps at every screen size, with no network asset.
export function ArcadeScene() {
  return (
    <View style={styles.scene} accessible={false} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 480 180" preserveAspectRatio="xMidYMid slice">
        <Rect width="480" height="180" fill="#20151E" />
        <Path d="M0 150H35V110H65V90H100V120H135V145H175V115H210V75H240V100H265V150H320V100H350V65H375V95H410V130H450V110H480V180H0Z" fill="#3B202D" />
        <Path d="M0 167H50V147H80V160H145V140H165V155H230V132H255V155H305V140H335V160H400V140H435V155H480V180H0Z" fill="#673044" />
        {[ [30,35], [96,57], [185,25], [300,40], [420,28], [453,85] ].map(([x,y]) => (
          <Path key={x} d={`M${x} ${y-4}h3v3h3v3h-3v3h-3v-3h-3v-3h3Z`} fill="#F7DDE1" />
        ))}
        <Path d="M340 24h16v5h5v16h-5v5h-16v-5h-5V29h5Z" fill="#F2EDF0" />
        <Path d="M210 75h14V61h18v14h14v32h-14v14h-18v-14h-14Z" fill="#110D14" />
        <Path d="M217 78h9V66h12v12h10v25h-10v12h-12v-12h-9Z" fill="#B84053" />
        <Rect x="182" y="86" width="105" height="8" fill="#ECECF2" />
        <Path d="M179 69h11v42h-11v-9h-7V78h7ZM280 69h11v9h7v24h-7v9h-11Z" fill="#F04A59" />
        <Path d="M0 173H480V180H0Z" fill="#F04A59" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: "100%", height: 170, overflow: "hidden", borderRadius: 12 }
});
