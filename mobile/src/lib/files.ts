// Files on the device: picking the resume, and saving/sharing results.
// Android/iOS use expo-file-system and expo-sharing. On web neither works with local
// files, so the browser's File and a normal download are used instead.
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useCallback, useRef, useState } from "react";
import { Platform } from "react-native";

import { fileError, type PickedFile } from "./api";
import { useResume } from "./resume";

const IS_WEB = Platform.OS === "web";

const DOCUMENT_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export const MIME_TYPES = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  txt: "text/plain",
} as const;

// Only one document picker may be open at a time; a second getDocumentAsync call while
// one is open is rejected ("Different document picking in progress"). This lock is
// shared by every screen, because the drawer keeps all of them mounted.
let pickerOpen = false;

export type PickResult = { file: PickedFile } | { error: string } | null;

/**
 * Opens the file picker. Returns the resume, an error message, or null if the user
 * cancelled (or a picker is already open). On Android/iOS the file is copied into the
 * cache under its original name, because the picker's own copy can have a random name
 * and the backend reads the extension.
 */
export async function pickResume(): Promise<PickResult> {
  if (pickerOpen) return null;
  pickerOpen = true;
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: DOCUMENT_TYPES,
      // Android: no picker copy. Its copy lands in cacheDir/DocumentPicker, which in
      // Expo Go is outside the app's own folders, so it cannot be read ("Missing READ
      // permission"). The content:// uri it returns instead can be read.
      // iOS: the picker's copy sits inside the app's sandbox and is readable.
      copyToCacheDirectory: Platform.OS !== "android",
    });
    // Cancelled: go back quietly.
    if (picked.canceled || picked.assets.length === 0) return null;
    return await keepPickedFile(picked.assets[0]);
  } catch (err) {
    return {
      error: `Could not open the file picker: ${(err as Error).message}`,
    };
  } finally {
    pickerOpen = false;
  }
}

async function keepPickedFile(
  asset: DocumentPicker.DocumentPickerAsset,
): Promise<PickResult> {
  const problem = fileError({ name: asset.name, size: asset.size });
  if (problem) return { error: problem };

  if (IS_WEB) {
    if (!asset.file)
      return { error: "Could not read the file. Please choose it again." };
    return {
      file: {
        uri: asset.uri,
        name: asset.name,
        size: asset.size,
        webFile: asset.file,
      },
    };
  }

  try {
    // Keep the original name: the backend tells PDF from DOCX by the extension.
    const target = new File(
      Paths.cache,
      "resume",
      asset.name.replace(/[\\/]/g, "_"),
    );
    target.create({ intermediates: true, overwrite: true });
    await copyPicked(asset.uri, target);
    return { file: { uri: target.uri, name: asset.name, size: asset.size } };
  } catch (err) {
    return { error: `Could not read the file: ${(err as Error).message}` };
  }
}

/**
 * Copies the picked file into the app's own cache. A content:// uri (Android) is read
 * through the content resolver: first with the File API, then with the legacy
 * copyAsync, which opens it with openInputStream and works in Expo Go too.
 */
async function copyPicked(uri: string, target: File): Promise<void> {
  const scheme = uri.split(":")[0];
  let first: string;
  try {
    await new File(uri).copy(target, { overwrite: true });
    return;
  } catch (err) {
    first = (err as Error).message;
  }
  if (scheme !== "content") {
    throw new Error(`[${scheme}] ${first}`);
  }
  try {
    await LegacyFileSystem.copyAsync({ from: uri, to: target.uri });
  } catch (err) {
    throw new Error(
      `[content] File API: ${first} | legacy copy: ${(err as Error).message}`,
    );
  }
}

/**
 * The resume picker for a screen: picks a file, stores it as the app's current resume,
 * and tells the screen whether the picker is open (to disable its "Choose" button) and
 * what went wrong. Home, the Analyzer, Auto-Improve and the other tools all use this.
 */
export function useResumePicker() {
  const { setFile } = useResume();
  const picking = useRef(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = useCallback(async (): Promise<PickedFile | null> => {
    if (picking.current) return null;
    picking.current = true;
    setOpen(true);
    setError(null);
    try {
      const result = await pickResume();
      if (!result) return null;
      if ("error" in result) {
        setError(result.error);
        return null;
      }
      setFile(result.file);
      return result.file;
    } finally {
      picking.current = false;
      setOpen(false);
    }
  }, [setFile]);

  return { choose, picking: open, error };
}

/**
 * Saves text or bytes as a file.
 * - Android/iOS: writes it to the cache and opens the share sheet (Save to Files, Drive, WhatsApp…).
 * - Web: downloads it through the browser.
 */
export async function shareFile(
  name: string,
  content: string | Uint8Array,
  mimeType: string,
): Promise<void> {
  if (IS_WEB) {
    downloadInBrowser(name, content, mimeType);
    return;
  }
  const file = new File(Paths.cache, "exports", name);
  file.create({ intermediates: true, overwrite: true });
  await file.write(content);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

function downloadInBrowser(
  name: string,
  content: string | Uint8Array,
  mimeType: string,
): void {
  const type =
    typeof content === "string" ? `${mimeType};charset=utf-8` : mimeType;
  const blob = new Blob([content as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Revoke later: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
