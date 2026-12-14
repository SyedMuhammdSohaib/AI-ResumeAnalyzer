import { downloadNewUpdate, restartIntoUpdate, updatesEnabled, versionLabel } from "@/lib/updates";

// The state of expo-updates in the running app. Getters: the mocks are built before the
// variables below are assigned.
const mockUpdates = {
  isEnabled: true,
  isEmbeddedLaunch: true,
  createdAt: null as Date | null,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
};
jest.mock("expo-updates", () => ({
  get isEnabled() {
    return mockUpdates.isEnabled;
  },
  get isEmbeddedLaunch() {
    return mockUpdates.isEmbeddedLaunch;
  },
  get createdAt() {
    return mockUpdates.createdAt;
  },
  checkForUpdateAsync: () => mockUpdates.checkForUpdateAsync(),
  fetchUpdateAsync: () => mockUpdates.fetchUpdateAsync(),
  reloadAsync: () => mockUpdates.reloadAsync(),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

const noUpdate = { isAvailable: false, isRollBackToEmbedded: false };
const newUpdate = { isAvailable: true, isRollBackToEmbedded: false };
const rollback = { isAvailable: false, isRollBackToEmbedded: true };

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdates.isEnabled = true;
  mockUpdates.isEmbeddedLaunch = true;
  mockUpdates.createdAt = null;
});

describe("versionLabel", () => {
  it("shows only the version in Expo Go and development builds", () => {
    mockUpdates.isEnabled = false;
    expect(updatesEnabled()).toBe(false);
    expect(versionLabel()).toBe("Version 1.0.0");
  });

  it("says built-in when the APK runs its own code", () => {
    expect(versionLabel()).toBe("Version 1.0.0 · built-in");
  });

  it("shows the date of a downloaded update", () => {
    mockUpdates.isEmbeddedLaunch = false;
    mockUpdates.createdAt = new Date(2026, 11, 14, 10);
    expect(versionLabel()).toBe("Version 1.0.0 · update of 14 Dec");
  });
});

describe("downloadNewUpdate", () => {
  it("reports up to date without downloading anything", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue(noUpdate);

    await expect(downloadNewUpdate()).resolves.toBe("upToDate");
    expect(mockUpdates.fetchUpdateAsync).not.toHaveBeenCalled();
  });

  it("downloads a new update and asks for a restart", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue(newUpdate);
    mockUpdates.fetchUpdateAsync.mockResolvedValue({ isNew: true, isRollBackToEmbedded: false });

    await expect(downloadNewUpdate()).resolves.toBe("ready");
  });

  it("treats a rollback to the built-in code as an update to restart into", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue(rollback);
    mockUpdates.fetchUpdateAsync.mockResolvedValue({ isNew: false, isRollBackToEmbedded: true });

    await expect(downloadNewUpdate()).resolves.toBe("ready");
  });

  it("stays up to date when the download brings nothing new", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue(newUpdate);
    mockUpdates.fetchUpdateAsync.mockResolvedValue({ isNew: false, isRollBackToEmbedded: false });

    await expect(downloadNewUpdate()).resolves.toBe("upToDate");
  });

  it("throws when the update server cannot be reached", async () => {
    mockUpdates.checkForUpdateAsync.mockRejectedValue(new Error("Network request failed"));

    await expect(downloadNewUpdate()).rejects.toThrow("Network request failed");
  });
});

describe("restartIntoUpdate", () => {
  it("reloads the app", async () => {
    mockUpdates.reloadAsync.mockResolvedValue(undefined);
    await restartIntoUpdate();
    expect(mockUpdates.reloadAsync).toHaveBeenCalled();
  });
});
