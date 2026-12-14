import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { ResumeProvider, useResume } from "@/lib/resume";

// AsyncStorage is the in-memory mock from jest.setup.ts.
const KEY = "resume-analyzer-language-v1";

beforeEach(async () => {
  await AsyncStorage.clear();
});

function renderResume() {
  return renderHook(() => useResume(), { wrapper: ResumeProvider });
}

describe("feedback language", () => {
  it("starts in English when nothing was saved", async () => {
    const { result } = await renderResume();
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalledWith(KEY));
    expect(result.current.language).toBe("English");
  });

  it("loads the language saved last time", async () => {
    await AsyncStorage.setItem(KEY, "Roman Urdu");
    const { result } = await renderResume();
    await waitFor(() => expect(result.current.language).toBe("Roman Urdu"));
  });

  it("ignores a saved value that is not a known language", async () => {
    await AsyncStorage.setItem(KEY, "French");
    const { result } = await renderResume();
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalledWith(KEY));
    expect(result.current.language).toBe("English");
  });

  it("saves a new choice so it is there after the app restarts", async () => {
    const { result } = await renderResume();
    await act(async () => {
      result.current.setLanguage("Urdu");
    });
    expect(result.current.language).toBe("Urdu");
    await expect(AsyncStorage.getItem(KEY)).resolves.toBe("Urdu");
  });
});

describe("useResume", () => {
  it("needs ResumeProvider around it", async () => {
    // React logs the thrown error; keep the test output clean.
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(renderHook(() => useResume())).rejects.toThrow(
      "useResume must be used inside <ResumeProvider>",
    );
    spy.mockRestore();
  });
});
