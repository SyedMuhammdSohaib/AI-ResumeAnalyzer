import { Alert, Platform } from "react-native";

/**
 * Yes/no question with a destructive "yes" button. Alert has no buttons on web, so the
 * browser's confirm is used there.
 */
export function confirmAction(
  title: string,
  message: string,
  yesLabel: string,
): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: yesLabel, style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
