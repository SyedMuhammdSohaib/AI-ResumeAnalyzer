// Expo's Metro config, plus Sentry's debug IDs so crash reports point at the right
// source lines once the source maps are uploaded.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
