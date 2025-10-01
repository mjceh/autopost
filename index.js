import { registerRootComponent } from "expo";
import { Platform } from "react-native";
import App from "./App";
import ReactNativeForegroundService from "@supersami/rn-foreground-service";

// =============================================================================
// FOREGROUND SERVICE REGISTRATION - MUST BE BEFORE registerRootComponent
// =============================================================================

console.log("🔧 Initializing foreground service...");

// Enhanced service availability tracking
global.foregroundServiceAvailable = false;
global.foregroundServiceDebug = {
  platform: Platform.OS,
  registrationAttempted: false,
  registrationSuccess: false,
  timestamp: Date.now(),
};

if (Platform.OS === "android") {
  try {
    console.log(
      "📱 Android platform detected, registering foreground service...",
    );

    // Register foreground service with only supported parameters
    ReactNativeForegroundService.register({
      config: {
        alert: true,
        onServiceErrorCallBack: (error) => {
          console.error("🔴 Foreground service error occurred:", error);
          global.foregroundServiceAvailable = false;
          global.foregroundServiceDebug.registrationSuccess = false;
          global.foregroundServiceDebug.lastError = error;
        },
      },
    });

    console.log("✅ Foreground service registered successfully");
    global.foregroundServiceAvailable = true;
    global.foregroundServiceDebug.registrationAttempted = true;
    global.foregroundServiceDebug.registrationSuccess = true;
  } catch (error) {
    console.error("❌ Failed to register foreground service:", error);
    console.error("❌ Error details:", JSON.stringify(error, null, 2));
    global.foregroundServiceAvailable = false;
    global.foregroundServiceDebug.registrationSuccess = false;
    global.foregroundServiceDebug.lastError = error;
  }
} else {
  console.log("ℹ️ Foreground service not available on platform:", Platform.OS);
  global.foregroundServiceAvailable = false;
}

// Debug service status after a short delay
setTimeout(() => {
  console.log("🔍 Service Status Check:", global.foregroundServiceDebug);
}, 2000);

// =============================================================================
// APP REGISTRATION - AFTER SERVICE SETUP
// =============================================================================

registerRootComponent(App);
console.log("✅ App root component registered");
