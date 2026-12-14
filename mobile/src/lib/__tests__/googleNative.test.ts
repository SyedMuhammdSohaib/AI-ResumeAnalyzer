import { Platform } from "react-native";

import { canUseNativeGoogle, signInWithGoogleNative, signOutOfGoogle } from "@/lib/googleNative";

// --- mocks -------------------------------------------------------------------------------

const mockConstants = { executionEnvironment: "standalone" };
jest.mock("expo-constants", () => ({
  __esModule: true,
  // A getter: the module is loaded before mockConstants is assigned.
  get default() {
    return mockConstants;
  },
  ExecutionEnvironment: { Bare: "bare", Standalone: "standalone", StoreClient: "storeClient" },
}));

jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  getRandomBytes: (count: number) => new Uint8Array(count).fill(0xab),
  digestStringAsync: async (_algorithm: string, data: string) => `sha256(${data})`,
}));

const mockSignInWithIdToken = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { signInWithIdToken: (...args: unknown[]) => mockSignInWithIdToken(...args) } },
  authErrorMessage: (error: { message: string }) => `auth: ${error.message}`,
}));

const mockGoogle = {
  configure: jest.fn(),
  checkPlayServices: jest.fn(),
  createAccount: jest.fn(),
  presentExplicitSignIn: jest.fn(),
  signOut: jest.fn(),
};
jest.mock("react-native-nitro-google-signin", () => {
  const statusCodes = {
    SIGN_IN_CANCELLED: "SIGN_IN_CANCELLED",
    IN_PROGRESS: "IN_PROGRESS",
    PLAY_SERVICES_NOT_AVAILABLE: "PLAY_SERVICES_NOT_AVAILABLE",
    DEVELOPER_ERROR: "DEVELOPER_ERROR",
  };
  return {
    GoogleOneTapSignIn: mockGoogle,
    statusCodes,
    isSuccessResponse: (r: { type: string }) => r.type === "success",
    isNoSavedCredentialFoundResponse: (r: { type: string }) => r.type === "noSavedCredentialFound",
    isErrorWithCode: (e: unknown) => typeof e === "object" && e !== null && "code" in e,
  };
});

// --- helpers -----------------------------------------------------------------------------

const WEB_CLIENT_ID = "123-web.apps.googleusercontent.com";
const RAW_NONCE = "ab".repeat(32);
const success = { type: "success", data: { idToken: "google-id-token" } };

function codedError(code: string) {
  return Object.assign(new Error(code), { code });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.replaceProperty(Platform, "OS", "android");
  mockConstants.executionEnvironment = "standalone";
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = WEB_CLIENT_ID;
  mockGoogle.checkPlayServices.mockResolvedValue(undefined);
  mockGoogle.createAccount.mockResolvedValue(success);
  mockSignInWithIdToken.mockResolvedValue({ error: null });
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
});

// --- tests -------------------------------------------------------------------------------

describe("canUseNativeGoogle", () => {
  it("is on in an Android app build with a web client ID", () => {
    expect(canUseNativeGoogle()).toBe(true);
  });

  it("is off in Expo Go, which has no native Google module", () => {
    mockConstants.executionEnvironment = "storeClient";
    expect(canUseNativeGoogle()).toBe(false);
  });

  it("is off on web and iOS", () => {
    jest.replaceProperty(Platform, "OS", "web");
    expect(canUseNativeGoogle()).toBe(false);
    jest.replaceProperty(Platform, "OS", "ios");
    expect(canUseNativeGoogle()).toBe(false);
  });

  it("is off when the web client ID is not set", () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = "  ";
    expect(canUseNativeGoogle()).toBe(false);
  });
});

describe("signInWithGoogleNative", () => {
  it("sends the hashed nonce to Google and the raw nonce to Supabase", async () => {
    await expect(signInWithGoogleNative()).resolves.toBeNull();

    expect(mockGoogle.configure).toHaveBeenCalledWith({
      webClientId: WEB_CLIENT_ID,
      nonce: `sha256(${RAW_NONCE})`,
    });
    expect(mockSignInWithIdToken).toHaveBeenCalledWith({
      provider: "google",
      token: "google-id-token",
      nonce: RAW_NONCE,
    });
  });

  it("opens Google's own dialog when the phone has no saved account", async () => {
    mockGoogle.createAccount.mockResolvedValue({ type: "noSavedCredentialFound", data: null });
    mockGoogle.presentExplicitSignIn.mockResolvedValue(success);

    await expect(signInWithGoogleNative()).resolves.toBeNull();
    expect(mockGoogle.presentExplicitSignIn).toHaveBeenCalled();
    expect(mockSignInWithIdToken).toHaveBeenCalled();
  });

  it("does nothing when the user closes the sheet", async () => {
    mockGoogle.createAccount.mockResolvedValue({ type: "cancelled", data: null });

    await expect(signInWithGoogleNative()).resolves.toBeNull();
    expect(mockSignInWithIdToken).not.toHaveBeenCalled();
  });

  it("shows Supabase's error when it rejects the token", async () => {
    mockSignInWithIdToken.mockResolvedValue({ error: { message: "Nonces mismatch" } });

    await expect(signInWithGoogleNative()).resolves.toBe("auth: Nonces mismatch");
  });

  it("explains a setup problem in Google Cloud", async () => {
    mockGoogle.createAccount.mockRejectedValue(codedError("DEVELOPER_ERROR"));

    await expect(signInWithGoogleNative()).resolves.toMatch(/SHA-1/);
  });

  it("explains missing Google Play services", async () => {
    mockGoogle.checkPlayServices.mockRejectedValue(codedError("PLAY_SERVICES_NOT_AVAILABLE"));

    await expect(signInWithGoogleNative()).resolves.toMatch(/Google Play services/);
    expect(mockGoogle.createAccount).not.toHaveBeenCalled();
  });

  it("stays quiet for a cancel or a second tap reported as an error", async () => {
    mockGoogle.createAccount.mockRejectedValue(codedError("SIGN_IN_CANCELLED"));
    await expect(signInWithGoogleNative()).resolves.toBeNull();

    mockGoogle.createAccount.mockRejectedValue(codedError("IN_PROGRESS"));
    await expect(signInWithGoogleNative()).resolves.toBeNull();
  });

  it("shows any other error's message", async () => {
    mockGoogle.createAccount.mockRejectedValue(new Error("Something broke"));

    await expect(signInWithGoogleNative()).resolves.toBe("Something broke");
  });

  it("needs the web client ID", async () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

    await expect(signInWithGoogleNative()).resolves.toBe("Google login is not set up.");
    expect(mockGoogle.configure).not.toHaveBeenCalled();
  });
});

describe("signOutOfGoogle", () => {
  it("signs out of Google in an app build", async () => {
    await signOutOfGoogle();
    expect(mockGoogle.signOut).toHaveBeenCalled();
  });

  it("does not touch the native module in Expo Go", async () => {
    mockConstants.executionEnvironment = "storeClient";
    await signOutOfGoogle();
    expect(mockGoogle.signOut).not.toHaveBeenCalled();
  });

  it("never throws, so logging out of the app still works", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockGoogle.signOut.mockRejectedValue(new Error("native failure"));

    await expect(signOutOfGoogle()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
