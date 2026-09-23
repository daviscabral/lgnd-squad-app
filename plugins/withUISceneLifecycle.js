const { withInfoPlist, withAppDelegate } = require("@expo/config-plugins");

const SCENE_DELEGATE_CLASS_NAME = "EXExpoAppSceneDelegate";

const APP_DELEGATE_CLASS_PATTERN = /class AppDelegate: ExpoAppDelegate \{/;
const APP_DELEGATE_CLASS_REPLACEMENT =
  "class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {";

// iOS now asserts at launch unless the app adopts the scene-based life cycle
// (see node_modules/expo/ios/AppDelegates/ExpoAppSceneDelegate.swift). Expo ships the
// scene delegate class but its bare template still creates the window/starts React Native
// from `didFinishLaunchingWithOptions`, which crashes once UIApplicationSceneManifest is set.
// This plugin removes that manual window setup so ExpoAppSceneDelegate owns it instead.
const MANUAL_WINDOW_SETUP_PATTERN =
  /#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\(\n\s*withModuleName: "main",\n\s*in: window,\n\s*launchOptions: launchOptions\)\n#endif\n\n/;

function withUISceneLifecycle(config) {
  config = withInfoPlist(config, (config) => {
    config.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneDelegateClassName: SCENE_DELEGATE_CLASS_NAME,
          },
        ],
      },
    };

    return config;
  });

  config = withAppDelegate(config, (config) => {
    const { contents } = config.modResults;

    if (!APP_DELEGATE_CLASS_PATTERN.test(contents)) {
      throw new Error(
        "withUISceneLifecycle: could not find the AppDelegate class declaration to patch for UIScene lifecycle."
      );
    }

    if (!MANUAL_WINDOW_SETUP_PATTERN.test(contents)) {
      throw new Error(
        "withUISceneLifecycle: could not find the manual window/startReactNative setup to remove for UIScene lifecycle."
      );
    }

    config.modResults.contents = contents
      .replace(APP_DELEGATE_CLASS_PATTERN, APP_DELEGATE_CLASS_REPLACEMENT)
      .replace(
        MANUAL_WINDOW_SETUP_PATTERN,
        "    // Window creation and React Native startup happen in ExpoAppSceneDelegate.\n\n"
      );

    return config;
  });

  return config;
}

module.exports = withUISceneLifecycle;
