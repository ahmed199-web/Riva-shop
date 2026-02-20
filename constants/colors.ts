const purple = {
  primary: "#7C3AED",
  primaryDark: "#6B21A8",
  primaryLight: "#A78BFA",
  accent: "#DDD6FE",
  gradientStart: "#7C3AED",
  gradientEnd: "#4C1D95",
  background: "#FAF5FF",
  card: "#FFFFFF",
  text: "#1E1B4B",
  textSecondary: "#6B7280",
  textLight: "#FFFFFF",
  border: "#E9D5FF",
  success: "#10B981",
  warning: "#F59E0B",
  error: "#EF4444",
  info: "#3B82F6",
};

const dark = {
  primary: "#C47BE4",
  primaryDark: "#A855F7",
  primaryLight: "#C47BE4",
  accent: "#1E1444",
  gradientStart: "#C47BE4",
  gradientEnd: "#050E3C",
  background: "#050E3C",
  card: "#0D1B4A",
  text: "#FFFFFF",
  textSecondary: "#A0A8C0",
  textLight: "#FFFFFF",
  border: "#1A2550",
  success: "#10B981",
  warning: "#F59E0B",
  error: "#EF4444",
  info: "#3B82F6",
};

export function getColors(isDark: boolean) {
  return isDark ? { ...dark, tint: dark.primary, tabIconDefault: "#555", tabIconSelected: dark.primary }
    : { ...purple, tint: purple.primary, tabIconDefault: "#ccc", tabIconSelected: purple.primary };
}

export default {
  light: {
    ...purple,
    tint: purple.primary,
    tabIconDefault: "#ccc",
    tabIconSelected: purple.primary,
  },
};
