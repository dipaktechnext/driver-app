import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { ref, set } from "firebase/database";
import { realTimeDb } from "./firebase";

export const BACKGROUND_LOCATION_TASK = "BACKGROUND_LIVE_TRACKING";
// ─── Memory cache ────────────────────────────────────────────────────────────
let cachedDriverId: string | null = null;
export const clearDriverCache = () => {
  cachedDriverId = null;
  console.log("🧹 Driver cache cleared");
};
export const updateDriverCache = (driverId: string) => {
  if (
    driverId &&
    driverId !== "null" &&
    driverId !== "undefined" &&
    driverId !== ""
  ) {
    cachedDriverId = driverId;
    console.log(`✅ Driver cache updated: ${cachedDriverId}`);
  }
};
// ─── Firebase write with retry ───────────────────────────────────────────────
const writeToFirebaseWithRetry = async (
  path: string,
  data: any,
  retries = 3,
) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await set(ref(realTimeDb, path), data);
      console.log(`✅ Firebase write success (attempt ${attempt})`);
      return true;
    } catch (error) {
      console.error(`❌ Firebase write failed (${attempt}/${retries}):`, error);
      if (attempt === retries) return false;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
  return false;
};
// ─── Background task ─────────────────────────────────────────────────────────
TaskManager.defineTask(
  BACKGROUND_LOCATION_TASK,
  async ({ data, error }: any) => {
    if (error) {
      console.error("❌ Background Location Error:", error);
      return;
    }
    if (!data?.locations?.length) {
      console.log("⚠️ No location data received");
      return;
    }

    const location = data.locations[0];
    console.log(
      `📍 [BG] ${location.coords.latitude}, ${location.coords.longitude}`,
    );

    try {
      // Resolve driver ID from cache or AsyncStorage
      if (!cachedDriverId) {
        const userInfoRaw = await AsyncStorage.getItem("user_info");
        if (!userInfoRaw) {
          console.log("⚠️ No user_info found");
          return;
        }

        try {
          const parsed = JSON.parse(userInfoRaw);
          const userObj = parsed.user ?? parsed;
          const id = userObj?.id?.toString();
          if (id && id !== "null" && id !== "undefined" && id !== "") {
            cachedDriverId = id;
            console.log(`✅ Driver ID cached: ${cachedDriverId}`);
          } else {
            console.log("⚠️ Invalid driver ID");
            return;
          }
        } catch (e) {
          console.error("❌ Error parsing user_info:", e);
          return;
        }
      }

      if (!cachedDriverId) {
        console.log("⚠️ Driver validation failed");
        return;
      }

      await writeToFirebaseWithRetry(`active_drivers/${cachedDriverId}`, {
        heading: location.coords.heading ?? 0,
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        speed: location.coords.speed ?? 0,
        timestamp: location.timestamp,
      });
    } catch (err) {
      console.error("❌ Background processing error:", err);
    }
  },
);

// ─── Start background location ───────────────────────────────────────────────
export const startBackgroundLocation = async (): Promise<boolean> => {
  try {
    // FIX 1: skip if already running — avoids "task already started" crash
    const isAlreadyRunning = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    ).catch(() => false);

    if (isAlreadyRunning) {
      console.log("✅ Background location already running");
      return true;
    }

    // FIX 2: task must be defined before starting
    if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
      console.log("❌ Task not defined");
      return false;
    }

    // FIX 3: only request background permission here (foreground was already
    // granted in Booking.tsx before this function is called)
    const { status: backgroundStatus } =
      await Location.requestBackgroundPermissionsAsync();
    if (backgroundStatus !== "granted") {
      console.log("❌ Background permission denied");
      return false;
    }

    // FIX 4: startLocationUpdatesAsync returns void, not a boolean —
    // wrap in try/catch and treat no-throw as success
    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000,
      distanceInterval: 10,
      deferredUpdatesInterval: 10000,
      deferredUpdatesDistance: 50,
      foregroundService: {
        notificationTitle: "📍 Live Tracking",
        notificationBody: "Driver location is being shared",
        notificationColor: "#F29D38",
      },
      activityType: Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
    });

    console.log("✅ Background location started");
    return true;
  } catch (error: any) {
    // FIX 5: "already started" is not a real error — treat it as success
    const msg: string = error?.message ?? "";
    if (
      msg.includes("already started") ||
      msg.includes("already been started")
    ) {
      console.log("✅ Background location was already started");
      return true;
    }
    console.error("❌ Error starting background location:", error);
    return false;
  }
};

// ─── Stop background location ────────────────────────────────────────────────
export const stopBackgroundLocation = async (): Promise<boolean> => {
  try {
    // FIX 6: only stop if actually running — avoids crash when stopping
    // a task that was never started (e.g. user stops ride immediately)
    const isRunning = await Location.hasStartedLocationUpdatesAsync(
      BACKGROUND_LOCATION_TASK,
    ).catch(() => false);

    if (!isRunning) {
      console.log("ℹ️ Background location was not running");
      return true;
    }

    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    console.log("✅ Background location stopped");
    return true;
  } catch (error) {
    console.error("❌ Error stopping background location:", error);
    return false;
  }
};
