const { withAndroidStyles } = require("@expo/config-plugins");

/**
 * Edge-to-edge on API 35+/36: drop deprecated theme statusBarColor (Play Console warning).
 * Bar appearance is handled in JS via expo-status-bar + safe-area insets.
 */
function withInCloserAndroidTheme(config) {
  return withAndroidStyles(config, (config) => {
    const styles = config.modResults.resources?.style;
    if (!Array.isArray(styles)) {
      return config;
    }

    const themeIndex = styles.findIndex((s) => s.$?.name === "AppTheme");
    if (themeIndex === -1) {
      return config;
    }

    const theme = styles[themeIndex];
    const items = Array.isArray(theme.item) ? theme.item : [];
    const filtered = items.filter((item) => item.$?.name !== "android:statusBarColor");

    const hasLightStatusBar = filtered.some(
      (item) => item.$?.name === "android:windowLightStatusBar"
    );
    if (!hasLightStatusBar) {
      filtered.push({
        _: "true",
        $: { name: "android:windowLightStatusBar", "tools:targetApi": "23" },
      });
    }

    styles[themeIndex] = { ...theme, item: filtered };
    return config;
  });
}

module.exports = withInCloserAndroidTheme;