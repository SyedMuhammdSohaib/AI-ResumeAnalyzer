// Runs before every test file (package.json "jest.setupFiles").
// AsyncStorage is a native module, so tests use the in-memory copy that ships with it.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
