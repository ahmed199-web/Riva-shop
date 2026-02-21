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
  primary: "#D4A0E8",
  primaryDark: "#B068D4",
  primaryLight: "#E4C1F0",
  accent: "#141035",
  gradientStart: "#D4A0E8",
  gradientEnd: "#050E3C",
  background: "#050E3C",
  card: "#0D1847",
  text: "#F0ECF8",
  textSecondary: "#9A9FBF",
  textLight: "#FFFFFF",
  border: "#1C2555",
  success: "#34D399",
  warning: "#FBBF24",
  error: "#F87171",
  info: "#60A5FA",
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
