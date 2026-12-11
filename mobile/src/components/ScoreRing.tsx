import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { colors, fonts, scoreColor } from "@/lib/theme";

type Props = {
  score: number;
  /** Width and height of the ring. */
  size?: number;
  stroke?: number;
  /** Small text under the number. */
  caption?: string;
  scoreSize?: number;
  captionSize?: number;
};

/** ATS score ring. Analyzer results use the big default; Home uses a 96px one. */
export default function ScoreRing({
  score,
  size = 132,
  stroke = 12,
  caption = "/100",
  scoreSize = 34,
  captionSize = 13,
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);
  const center = size / 2;

  return (
    <View
      style={[styles.ring, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`ATS score ${clamped} out of 100`}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.track}
          strokeWidth={stroke}
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={scoreColor(clamped)}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.value}>
        <Text
          style={[
            styles.score,
            { fontSize: scoreSize, lineHeight: scoreSize + 2 },
          ]}
          maxFontSizeMultiplier={1.2}
        >
          {clamped}
        </Text>
        <Text
          style={[styles.caption, { fontSize: captionSize }]}
          maxFontSizeMultiplier={1.2}
        >
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignSelf: "center" },
  value: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  score: { color: colors.text, fontFamily: fonts.heading },
  caption: { color: colors.muted, fontFamily: fonts.body },
});
