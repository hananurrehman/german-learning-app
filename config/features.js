const enabled = (value) =>
  ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());

// EXPO_PUBLIC_ variables are embedded at build time by Expo. These flags control
// which optional experiences are registered in the app navigation.
export const FEATURE_FLAGS = Object.freeze({
  quickScrum: enabled(process.env.EXPO_PUBLIC_ENABLE_QUICK_SCRUM),
});
