export default {
  expo: {
    name: 'كورة شبرا', slug: 'shubra-football', scheme: 'shubramatch', version: '1.0.0', orientation: 'default', userInterfaceStyle: 'light',
    ios: { supportsTablet: true, bundleIdentifier: 'com.shubramatch.app', infoPlist: { CFBundleLocalizations: ['ar'], CFBundleDevelopmentRegion: 'ar', ITSAppUsesNonExemptEncryption: false } },
    android: { package: 'com.shubramatch.app' },
    web: { bundler: 'metro', name: 'كورة شبرا', lang: 'ar' },
    plugins: ['expo-router'],
    experiments: { typedRoutes: true },
  },
};
