/**
 * Color palette for InCloser app
 * Extracted from design system for consistency
 */

export const colors = {
  // Brand colors
  primary: "#FF4FA3",
  primaryDark: "#E03D8F",
  
  // Text colors
  text: {
    primary: "#1A1A1A",
    secondary: "#666666",
    tertiary: "#999999",
    white: "#FFFFFF",
  },
  
  // Background colors
  background: {
    white: "#FFFFFF",
    light: "#F8F8F8",
    card: "#FFFFFF",
  },
  
  // Input colors
  input: {
    border: "#E0E0E0",
    borderFocused: "#FF4FA3",
    background: "#FFFFFF",
    placeholder: "#999999",
  },
  
  // Link colors
  link: {
    primary: "#FF4FA3",
    underline: "#FF4FA3",
  },
  
  // Gradient colors
  gradient: {
    welcome: {
      start: "#FFE5F1",
      end: "#E8F4FF",
    },
    femaleDashboard: {
      start: "#FFF0F7",
      end: "#E8F4FF",
    },
  },

  /** Shared home / menu surfaces (male + female dashboards). */
  femaleHome: {
    onSurface: "#1A1A1A",
    onSurfaceVariant: "#666666",
    logoBlue: "#4281CA",
    logoPink: "#E04789",
    surfaceGlass: "rgba(255, 255, 255, 0.72)",
    surfaceGlassNav: "rgba(255, 247, 251, 0.92)",
    chevron: "#A3A3A3",
    outline: "#E7ECFF",
    outlineMuted: "#E8E8E8",
    specialGreen: "#14AE5C",
    disabledControl: "#C9C9C9",
    callModeTrack: "#E0E0E0",
  },

  /** Voice / video call in-progress UI. */
  callCommunication: {
    surface: "#2D1F42",
    primary: "#FF4FA3",
    statusCard: "rgba(255, 255, 255, 0.14)",
    onlineStatus: "#4ADE80",
    whiteContainer: "#FFFFFF",
  },

  // Button colors
  button: {
    primary: "#FF4FA3",
    primaryShadow: "#FF4FA3",
  },
} as const;

export type Colors = typeof colors;
