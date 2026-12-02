import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Constants for storage keys
const TOKEN_STORAGE_KEY = "@fcm_token";
const TOKEN_TIMESTAMP_KEY = "@fcm_token_timestamp";
const DEVICE_ID_KEY = "@device_id";

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Get or generate a unique device ID
 */
export async function getDeviceId() {
  try {
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);

    if (!deviceId) {
      const deviceName = Device.deviceName || Device.modelName || "unknown";
      const osVersion = Device.osVersion || "unknown";
      const manufacturer = Device.manufacturer || "unknown";
      const brand = Device.brand || "unknown";

      deviceId = `${brand}-${manufacturer}-${deviceName}-${osVersion}-${Platform.OS}`;
      await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
    }

    return deviceId;
  } catch (error) {
    console.error("Error getting device ID:", error);
    return `fallback-${Date.now()}`;
  }
}

/**
 * Get FCM token with caching and refresh support
 * @param {boolean} forceRefresh - Force refresh the token
 * @returns {Promise<string|null>} FCM token or null
 */
export async function getFCMToken(forceRefresh = false) {
  if (!Device.isDevice) {
    console.log("Not a physical device, skipping token generation");
    return null;
  }

  if (!forceRefresh) {
    try {
      const cachedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
      const timestamp = await AsyncStorage.getItem(TOKEN_TIMESTAMP_KEY);

      if (cachedToken && timestamp) {
        const age = Date.now() - parseInt(timestamp, 10);
        if (age < 24 * 60 * 60 * 1000) {
          console.log("Using cached FCM token");
          return cachedToken;
        }
      }
    } catch (error) {
      console.error("Error reading cached token:", error);
    }
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
        sound: "default",
        showBadge: true,
      });
    }

    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("Notification permissions not granted");
      return null;
    }

    const token = await Notifications.getDevicePushTokenAsync();
    console.log("New FCM Token obtained:", token.data);

    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token.data);
    await AsyncStorage.setItem(TOKEN_TIMESTAMP_KEY, Date.now().toString());

    return token.data;
  } catch (error) {
    console.error("Error getting FCM token:", error);
    return null;
  }
}

// ✅ NAYA FUNCTION - Login ke time fresh token lene ke liye
export async function getFCMTokenForLogin() {
  console.log("🔄 Getting fresh FCM token for login...");
  try {
    // 🔥 Force refresh with true
    const token = await getFCMToken(true);
    if (token) {
      console.log("✅ Fresh FCM token obtained for login");
    } else {
      console.log("❌ Failed to get FCM token for login");
    }
    return token;
  } catch (error) {
    console.error("Error getting FCM token for login:", error);
    return null;
  }
}

/**
 * Force refresh the FCM token
 */
export async function refreshFCMToken() {
  console.log("Refreshing FCM token...");
  try {
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    await AsyncStorage.removeItem(TOKEN_TIMESTAMP_KEY);
    const newToken = await getFCMToken(true);
    console.log("Token refreshed:", newToken);
    return newToken;
  } catch (error) {
    console.error("Error refreshing FCM token:", error);
    return null;
  }
}

/**
 * Delete the FCM token (for logout)
 */
export async function deleteFCMToken() {
  try {
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
    await AsyncStorage.removeItem(TOKEN_TIMESTAMP_KEY);
    console.log("FCM token deleted successfully");
  } catch (error) {
    console.error("Error deleting FCM token:", error);
  }
}

/**
 * Check if token has changed
 */
export async function hasTokenChanged(newToken) {
  try {
    const storedToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    return storedToken !== newToken && storedToken !== null;
  } catch (error) {
    console.error("Error checking token change:", error);
    return false;
  }
}

/**
 * Get notification permissions status
 */
export async function getNotificationPermissions() {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  } catch (error) {
    console.error("Error getting permissions:", error);
    return "undetermined";
  }
}

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions() {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    console.log("Notification permissions:", status);
    return status;
  } catch (error) {
    console.error("Error requesting permissions:", error);
    return "undetermined";
  }
}

/**
 * Check if notifications are enabled
 */
export async function areNotificationsEnabled() {
  try {
    const status = await getNotificationPermissions();
    return status === "granted";
  } catch (error) {
    console.error("Error checking notifications:", error);
    return false;
  }
}
