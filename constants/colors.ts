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

export default {
  light: {
    ...purple,
    tint: purple.primary,
    tabIconDefault: "#ccc",
    tabIconSelected: purple.primary,
  },
};
