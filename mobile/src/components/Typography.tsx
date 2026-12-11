// Text and TextInput that grow with the phone's font-size setting only up to 1.2x,
// so a large system font does not break the layout. Import these instead of the
// react-native ones in screens that follow the design.
import type { ComponentProps } from "react";
import { Text as RNText, TextInput as RNTextInput } from "react-native";

export const MAX_FONT_SCALE = 1.2;

export function Text(props: ComponentProps<typeof RNText>) {
  return <RNText maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
}

// React 19 passes `ref` as a normal prop, so it reaches the native input.
export function TextInput(props: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
}
