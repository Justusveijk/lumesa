import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Everything lives in app.json. This only adds Google sign-in's native setup when its iOS client id
 * is set (EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, in the EAS environment), so builds without it keep working.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
  const plugins = [...(config.plugins ?? [])];
  if (iosClientId) {
    const id = iosClientId.replace(/\.apps\.googleusercontent\.com$/, '');
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: `com.googleusercontent.apps.${id}` }]);
  }
  return { ...config, plugins } as ExpoConfig;
};
