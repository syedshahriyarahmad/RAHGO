module.exports = ({ config }) => ({
  ...config,
  extra: {
    ...(config.extra || {}),
    apiUrl: process.env.EXPO_PUBLIC_RAHGO_API_URL || "",
    eas: {
      ...((config.extra && config.extra.eas) || {}),
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID || undefined
    }
  }
});
