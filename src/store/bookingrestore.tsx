import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { get, ref, set } from "firebase/database";
import { getDistance } from "geolib";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    ScrollView,
    StyleSheet,
    Text,
    ToastAndroid,
    TouchableOpacity,
    View,
} from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import { realTimeDb } from "../../firebase";
import {
    clearDriverCache,
    startBackgroundLocation,
    stopBackgroundLocation,
    updateDriverCache,
} from "../../locationTask";

// ---------- Responsive imports ----------
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";

const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
const { width: SCREEN_WIDTH } = Dimensions.get("window");
interface Coordinate {
  latitude: number;
  longitude: number;
}
type RideStatus = "idle" | "started" | "arrived" | "ongoing" | "completed";
const NEAR_PICKUP_THRESHOLD = 100;
const NEAR_DEST_THRESHOLD = 100;
const ROUTE_RESYNC_DISTANCE = 10;

const CAMERA_LOOK_AHEAD = 200;
const ZOOM_NAVIGATION = 18.5;
const ZOOM_OVERVIEW = 14;

// ─── Helpers ─────────────────────────────────────────────────────────────────
const geocodeAddress = async (address: string): Promise<Coordinate | null> => {
  try {
    if (!address?.trim()) return null;
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      address,
    )}&key=${GOOGLE_MAPS_API_KEY}`;
    const data = await (await fetch(url)).json();
    if (data.status === "OK" && data.results?.length) {
      const loc = data.results[0].geometry.location;
      return { latitude: loc.lat, longitude: loc.lng };
    }
    return null;
  } catch {
    return null;
  }
};

const decodePolyline = (encoded: string): Coordinate[] => {
  if (!encoded) return [];
  const points: Coordinate[] = [];
  let index = 0,
    lat = 0,
    lng = 0;
  try {
    while (index < encoded.length) {
      let b,
        shift = 0,
        result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      lat += result & 1 ? ~(result >> 1) : result >> 1;
      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      lng += result & 1 ? ~(result >> 1) : result >> 1;
      points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
    }
  } catch {
    return [];
  }
  return points;
};

const distanceToSegment = (
  point: Coordinate,
  segStart: Coordinate,
  segEnd: Coordinate,
): number => {
  const x = point.latitude;
  const y = point.longitude;
  const x1 = segStart.latitude;
  const y1 = segStart.longitude;
  const x2 = segEnd.latitude;
  const y2 = segEnd.longitude;

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (dx === 0 && dy === 0) {
    return getDistance(point, segStart);
  }

  const t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);

  if (t < 0) return getDistance(point, segStart);
  if (t > 1) return getDistance(point, segEnd);

  const projX = x1 + t * dx;
  const projY = y1 + t * dy;

  return getDistance(point, { latitude: projX, longitude: projY });
};

const trimPolyline = (
  polyline: Coordinate[],
  driverPos: Coordinate,
): Coordinate[] => {
  if (polyline.length < 2) return polyline;

  let closestIdx = 0;
  let minDist = Infinity;

  for (let i = 0; i < polyline.length; i++) {
    const d = getDistance(driverPos, polyline[i]);
    if (d < minDist) {
      minDist = d;
      closestIdx = i;
    }
  }

  if (minDist < 50) {
    const startIdx = Math.max(0, closestIdx - 2);
    return [driverPos, ...polyline.slice(startIdx + 1)];
  }

  let bestSegmentIdx = 0;
  let bestSegmentDist = Infinity;

  for (let i = 0; i < polyline.length - 1; i++) {
    const p1 = polyline[i];
    const p2 = polyline[i + 1];
    const d = distanceToSegment(driverPos, p1, p2);
    if (d < bestSegmentDist) {
      bestSegmentDist = d;
      bestSegmentIdx = i;
    }
  }

  const startIdx = Math.max(0, bestSegmentIdx - 1);
  return [driverPos, ...polyline.slice(startIdx + 1)];
};

const fetchRouteWithSteps = async (
  origin: Coordinate,
  dest: Coordinate,
): Promise<{
  polyline: Coordinate[];
  steps: {
    instruction: string;
    distance: string;
    maneuver: string;
    polyline?: Coordinate[];
  }[];
  distanceText: string;
  durationText: string;
}> => {
  try {
    if (!origin?.latitude || !dest?.latitude)
      return { polyline: [], steps: [], distanceText: "", durationText: "" };

    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${dest.latitude},${dest.longitude}&mode=driving&key=${GOOGLE_MAPS_API_KEY}&alternatives=false`;
    const data = await (await fetch(url)).json();

    if (data.status === "OK" && data.routes?.length) {
      const route = data.routes[0];
      const leg = route.legs?.[0];
      const pts = route.overview_polyline?.points;

      let fullPolyline: Coordinate[] = [];

      if (leg?.steps && leg.steps.length > 0) {
        for (const step of leg.steps) {
          if (step.polyline?.points) {
            const decoded = decodePolyline(step.polyline.points);
            fullPolyline = [...fullPolyline, ...decoded];
          }
        }
      }

      if (fullPolyline.length === 0 && pts) {
        fullPolyline = decodePolyline(pts);
      }

      const steps = (leg?.steps ?? []).map((s: any) => ({
        instruction: s.html_instructions?.replace(/<[^>]+>/g, "") ?? "",
        distance: s.distance?.text ?? "",
        maneuver: s.maneuver ?? "",
        polyline: s.polyline?.points ? decodePolyline(s.polyline.points) : [],
      }));

      return {
        polyline: fullPolyline,
        steps,
        distanceText: leg?.distance?.text ?? "",
        durationText: leg?.duration?.text ?? "",
      };
    }
    return { polyline: [], steps: [], distanceText: "", durationText: "" };
  } catch {
    return { polyline: [], steps: [], distanceText: "", durationText: "" };
  }
};

const lookAheadCenter = (
  coord: Coordinate,
  headingDeg: number,
  meters: number,
): Coordinate => {
  const R = 6378137;
  const bearingRad = (headingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(bearingRad)) / R;
  const dLng =
    (meters * Math.sin(bearingRad)) /
    (R * Math.cos((coord.latitude * Math.PI) / 180));
  return {
    latitude: coord.latitude + dLat * (180 / Math.PI),
    longitude: coord.longitude + dLng * (180 / Math.PI),
  };
};

// ─── Component ────────────────────────────────────────────────────────────────
const Booking = () => {
  const { bookingId: bookingIdFromParams } = useLocalSearchParams<{
    bookingId: string;
  }>();
  const mapRef = useRef<MapView | null>(null);
  const { getUser } = useUserStore();

  const user = getUser();
  const [rideResponse, setRideResponse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [rideStatus, setRideStatus] = useState<RideStatus>("idle");
  const [bookingStatus, setBookingStatus] = useState("");
  const [isHourly, setIsHourly] = useState(false);

  const [driverLocation, setDriverLocation] = useState<Coordinate | null>(null);
  const [pickupCoords, setPickupCoords] = useState<Coordinate | null>(null);
  const [destCoords, setDestCoords] = useState<Coordinate | null>(null);

  const [previewPickupRoute, setPreviewPickupRoute] = useState<Coordinate[]>(
    [],
  );
  const [previewDestRoute, setPreviewDestRoute] = useState<Coordinate[]>([]);
  const [activeRoute, setActiveRoute] = useState<Coordinate[]>([]);
  const fullRouteRef = useRef<Coordinate[]>([]);

  const [navSteps, setNavSteps] = useState<any[]>([]);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [eta, setEta] = useState("");
  const [routeDist, setRouteDist] = useState("");

  const [distToPickup, setDistToPickup] = useState(0);
  const [distToDest, setDistToDest] = useState(0);
  const [nearPickup, setNearPickup] = useState(false);
  const [nearDest, setNearDest] = useState(false);

  const [isMapReady, setIsMapReady] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [navMode, setNavMode] = useState(false);
  const [heading, setHeading] = useState(0);

  const pickupRef = useRef<Coordinate | null>(null);
  const destRef = useRef<Coordinate | null>(null);
  const driverRef = useRef<Coordinate | null>(null);
  const rideStatusRef = useRef<RideStatus>("idle");
  const lastSyncedPos = useRef<Coordinate | null>(null);
  const driverIdRef = useRef("");
  const watchId = useRef<any>(null);
  const headingRef = useRef(0);
  const navModeRef = useRef(false);
  const stepCoordsRef = useRef<Coordinate[]>([]);

  const hasDestination = !!destCoords;

  useEffect(() => {
    rideStatusRef.current = rideStatus;
  }, [rideStatus]);

  useEffect(() => {
    navModeRef.current = navMode;
  }, [navMode]);

  // ─── Firebase ───────────────────────────────────────────────────────────────
  const sendToFirebase = async (loc: Coordinate) => {
    try {
      let id = driverIdRef.current;
      if (!id) {
        const raw = await AsyncStorage.getItem("user_info");
        if (raw) {
          const obj = JSON.parse(raw);
          id = (obj?.user ?? obj)?.id?.toString() ?? "";
          driverIdRef.current = id;
          updateDriverCache(id);
        }
      }
      if (!id) return;
      await set(ref(realTimeDb, `active_drivers/${id}`), {
        latitude: loc.latitude,
        longitude: loc.longitude,
        timestamp: Date.now(),
      });
    } catch {}
  };

  const getPreviousLocation = async (
    id: string,
  ): Promise<Coordinate | null> => {
    try {
      const snap = await get(ref(realTimeDb, `active_drivers/${id}`));
      if (!snap.exists()) return null;
      const d = snap.val();
      if (Date.now() - (d.timestamp ?? 0) > 30 * 60 * 1000) return null;
      if (d.latitude && d.longitude)
        return { latitude: d.latitude, longitude: d.longitude };
    } catch {}
    return null;
  };

  // ─── Camera helpers ─────────────────────────────────────────────────────────
  const animateNavCamera = (loc: Coordinate, hdg: number) => {
    if (!mapRef.current) return;
    const center = lookAheadCenter(loc, hdg, CAMERA_LOOK_AHEAD);
    mapRef.current.animateCamera(
      {
        center,
        heading: hdg,
        pitch: 60,
        zoom: ZOOM_NAVIGATION,
        altitude: 400,
      },
      { duration: 400 },
    );
  };

  const fitMapToCoords = (coords: Coordinate[]) => {
    if (!mapRef.current || coords.length === 0) return;
    mapRef.current.fitToCoordinates(coords, {
      edgePadding: {
        top: moderateScale(120),
        right: moderateScale(40),
        bottom: moderateScale(200),
        left: moderateScale(40),
      },
      animated: true,
    });
  };

  const enterNavMode = () => {
    setNavMode(true);
    if (driverRef.current)
      animateNavCamera(driverRef.current, headingRef.current);
  };

  const exitNavMode = () => {
    setNavMode(false);
    if (mapRef.current) {
      mapRef.current.animateCamera(
        { pitch: 0, heading: 0, zoom: ZOOM_OVERVIEW },
        { duration: 500 },
      );
    }
  };

  // ─── GPS tracking ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!driverLocation || !isMapReady) return;

    if (navModeRef.current && isTracking) {
      animateNavCamera(driverLocation, heading);
    }

    if (fullRouteRef.current.length > 1) {
      const trimmed = trimPolyline(fullRouteRef.current, driverLocation);
      setActiveRoute(trimmed);
    }

    if (stepCoordsRef.current.length > 0 && navSteps.length > 0) {
      setCurrentStepIdx((prev) => {
        if (prev >= stepCoordsRef.current.length) return prev;
        const stepEnd = stepCoordsRef.current[prev];
        if (stepEnd && getDistance(driverLocation, stepEnd) < 30) {
          return Math.min(prev + 1, navSteps.length - 1);
        }
        return prev;
      });
    }
  }, [driverLocation, heading]);

  useEffect(() => {
    if (!driverLocation || !isTracking) return;
    const status = rideStatusRef.current;
    if (status !== "started" && status !== "ongoing") return;

    const target = status === "started" ? pickupRef.current : destRef.current;
    if (!target) return;

    const moved = lastSyncedPos.current
      ? getDistance(driverLocation, lastSyncedPos.current)
      : Infinity;

    if (moved >= ROUTE_RESYNC_DISTANCE) {
      lastSyncedPos.current = driverLocation;
      fetchRouteWithSteps(driverLocation, target).then(
        ({ polyline, steps, distanceText, durationText }) => {
          if (polyline.length) {
            fullRouteRef.current = polyline;
            setActiveRoute(trimPolyline(polyline, driverLocation));
          }
          if (steps.length) {
            setNavSteps(steps);
            setCurrentStepIdx(0);
            stepCoordsRef.current = steps.map((_, i) => {
              const frac = Math.floor(
                ((i + 1) / steps.length) * polyline.length,
              );
              return polyline[Math.min(frac, polyline.length - 1)];
            });
          }
          if (distanceText) setRouteDist(distanceText);
          if (durationText) setEta(durationText);
        },
      );
    }
  }, [driverLocation]);

  const startTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      ToastAndroid.show("Location permission denied", ToastAndroid.SHORT);
      return;
    }
    watchId.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 3,
      },
      async (loc) => {
        const cur: Coordinate = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        };
        const hdg = loc.coords.heading ?? headingRef.current;
        headingRef.current = hdg;

        setDriverLocation(cur);
        driverRef.current = cur;
        setHeading(hdg);

        if (pickupRef.current) {
          const d = getDistance(cur, pickupRef.current);
          setDistToPickup(d);
          setNearPickup(d <= NEAR_PICKUP_THRESHOLD);
        }
        if (destRef.current) {
          const d = getDistance(cur, destRef.current);
          setDistToDest(d);
          setNearDest(d <= NEAR_DEST_THRESHOLD);
        }

        await sendToFirebase(cur);
      },
    );
    setIsTracking(true);
  };

  const stopTracking = async () => {
    if (watchId.current) {
      try {
        await watchId.current.remove();
      } finally {
        watchId.current = null;
      }
    }
    setIsTracking(false);
  };

  const loadRoute = async (origin: Coordinate, dest: Coordinate) => {
    setIsRouteLoading(true);
    const { polyline, steps, distanceText, durationText } =
      await fetchRouteWithSteps(origin, dest);
    if (polyline.length) {
      fullRouteRef.current = polyline;
      setActiveRoute(trimPolyline(polyline, origin));
      lastSyncedPos.current = origin;
    }
    if (steps.length) {
      setNavSteps(steps);
      setCurrentStepIdx(0);
      stepCoordsRef.current = steps.map((_, i) => {
        const frac = Math.floor(((i + 1) / steps.length) * polyline.length);
        return polyline[Math.min(frac, polyline.length - 1)];
      });
    }
    if (distanceText) setRouteDist(distanceText);
    if (durationText) setEta(durationText);
    setIsRouteLoading(false);
    return polyline;
  };

  // ─── API CALLS ──────────────────────────────────────────────────────────────
  const updateBookingStatus = async (status: string): Promise<boolean> => {
    try {
      console.log(
        `📡 Updating booking ${rideResponse.id} to status: ${status}`,
      );

      const response = await apiClient.post(
        "booking-status-update",
        {
          booking_id: rideResponse.id.toString(),
          status,
        },
        { headers: { Authorization: `Bearer ${user?.userToken}` } },
      );

      console.log("✅ Status update response:", response.data);
      setBookingStatus(status);
      return true;
    } catch (e: any) {
      console.log("❌ Status update error:", e?.response?.data || e.message);
      ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
      return false;
    }
  };

  // ─── RIDE ACTIONS ───────────────────────────────────────────────────────────

  // 1️⃣ START RIDE - No API call, just start tracking
  const handleStartRide = async () => {
    const bgOk = await startBackgroundLocation();
    if (!bgOk) {
      Alert.alert("Error", "Failed to start background tracking");
      return;
    }
    setRideStatus("started");
    rideStatusRef.current = "started";
    setPreviewPickupRoute([]);
    setPreviewDestRoute([]);

    await startTracking();

    if (driverRef.current && pickupRef.current) {
      await loadRoute(driverRef.current, pickupRef.current);
      enterNavMode();
    }

    ToastAndroid.show("Heading to pickup...", ToastAndroid.SHORT);
  };

  // 2️⃣ ARRIVED - API call: status = "arrived"
  const handleArrived = async () => {
    if (!nearPickup) {
      ToastAndroid.show(
        `Get closer! ${Math.round(distToPickup)}m away`,
        ToastAndroid.LONG,
      );
      return;
    }

    const ok = await updateBookingStatus("arrived");
    if (!ok) return;

    setRideStatus("arrived");
    rideStatusRef.current = "arrived";
    fullRouteRef.current = [];
    setActiveRoute([]);
    setNavSteps([]);
    exitNavMode();

    ToastAndroid.show(
      "✅ Arrived! Waiting for passenger...",
      ToastAndroid.LONG,
    );
  };

  // 3️⃣ ONBOARD (Passenger Onboard) - API call: status = "ongoing"
  const handleOngoing = async () => {
    const ok = await updateBookingStatus("ongoing");
    if (!ok) return;

    setRideStatus("ongoing");
    rideStatusRef.current = "ongoing";

    // For hourly: no destination, just show pickup route
    if (isHourly) {
      // Stay in nav mode with pickup route
      if (driverRef.current && pickupRef.current) {
        await loadRoute(driverRef.current, pickupRef.current);
        enterNavMode();
      }
      ToastAndroid.show(
        "🔄 Passenger onboard! Hourly ride started.",
        ToastAndroid.LONG,
      );
      return;
    }

    // For point-to-point: load destination route
    if (destRef.current) {
      const origin = driverRef.current ?? pickupRef.current;
      if (origin) {
        await loadRoute(origin, destRef.current);
        enterNavMode();
      }
    }
    ToastAndroid.show(
      "👤 Passenger onboard! Heading to destination...",
      ToastAndroid.LONG,
    );
  };

  // 4️⃣ COMPLETE - API call: status = "completed"
  const handleCompleted = async () => {
    // For hourly: no destination check needed
    if (!isHourly && !nearDest) {
      ToastAndroid.show(
        `Get closer! ${Math.round(distToDest)}m away`,
        ToastAndroid.LONG,
      );
      return;
    }

    const ok = await updateBookingStatus("completed");
    if (!ok) return;

    setRideStatus("completed");
    rideStatusRef.current = "completed";
    setActiveRoute([]);
    setNavSteps([]);
    exitNavMode();
    await stopBackgroundLocation();
    await stopTracking();
    clearDriverCache();

    ToastAndroid.show("🎉 Ride completed!", ToastAndroid.LONG);
    Alert.alert("Ride Completed", "The ride has been completed successfully.", [
      { text: "OK", onPress: () => router.back() },
    ]);
  };

  const handleStop = () => {
    Alert.alert("Stop Ride", "Are you sure you want to stop tracking?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Stop",
        style: "destructive",
        onPress: async () => {
          await stopBackgroundLocation();
          await stopTracking();
          clearDriverCache();
          router.back();
        },
      },
    ]);
  };

  const handleChat = () => {
    if (!rideResponse?.user) {
      Alert.alert("Error", "Passenger info not available");
      return;
    }
    router.push({
      pathname: "/chatting",
      params: {
        passenger: JSON.stringify({
          id: rideResponse.user.id,
          name: rideResponse.user.name,
          phone: rideResponse.user.phone,
        }),
        booking: JSON.stringify({
          id: rideResponse.id,
          from_location: rideResponse.from_location,
          to_location: rideResponse.to_location,
          driver_id: rideResponse.driver_id,
        }),
        driverId: String(rideResponse.driver_id),
      },
    });
  };

  // ─── Bootstrap ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const raw = await AsyncStorage.getItem("user_info");
        if (raw) {
          const obj = JSON.parse(raw);
          const id = (obj?.user ?? obj)?.id?.toString() ?? "";
          driverIdRef.current = id;
          updateDriverCache(id);
        }

        let initLoc: Coordinate | null = await getPreviousLocation(
          driverIdRef.current,
        );
        if (!initLoc) {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const pos = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.BestForNavigation,
            });
            initLoc = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            };
          }
        }
        if (initLoc) {
          setDriverLocation(initLoc);
          driverRef.current = initLoc;
        }

        const res = await apiClient.post(
          "bookings",
          {},
          { headers: { Authorization: `Bearer ${user?.userToken}` } },
        );
        const list: any[] = res.data?.data ?? [];
        const trip = bookingIdFromParams
          ? list.find((b) => b.id.toString() === bookingIdFromParams)
          : list[0];

        if (!trip) {
          Alert.alert("Error", "Booking not found");
          return;
        }

        setRideResponse(trip);
        setBookingStatus(trip.status ?? "");

        // ✅ Check if Hourly booking
        const isHourlyBooking = trip.booking_type?.toLowerCase() === "hourly";
        setIsHourly(isHourlyBooking);

        let localPickup: Coordinate | null = null;
        if (trip.from_location) {
          localPickup = await geocodeAddress(trip.from_location);
          if (!localPickup && initLoc)
            localPickup = {
              latitude: initLoc.latitude + 0.005,
              longitude: initLoc.longitude + 0.005,
            };
          if (localPickup) {
            setPickupCoords(localPickup);
            pickupRef.current = localPickup;
          }
        }

        let localDest: Coordinate | null = null;
        // ✅ For hourly: NO destination
        if (
          !isHourlyBooking &&
          trip.to_location &&
          trip.to_location !== "null" &&
          trip.to_location !== ""
        ) {
          localDest = await geocodeAddress(trip.to_location);
          if (!localDest && initLoc)
            localDest = {
              latitude: initLoc.latitude + 0.01,
              longitude: initLoc.longitude + 0.01,
            };
          if (localDest) {
            setDestCoords(localDest);
            destRef.current = localDest;
          }
        }

        // idle preview
        if (initLoc && localPickup) {
          setIsRouteLoading(true);
          const r1 = await fetchRouteWithSteps(initLoc, localPickup);
          setPreviewPickupRoute(r1.polyline);

          if (!isHourlyBooking && localDest) {
            const r2 = await fetchRouteWithSteps(localPickup, localDest);
            if (r2.polyline.length) setPreviewDestRoute(r2.polyline);
          }

          setIsRouteLoading(false);
          setTimeout(() => {
            const pts = [initLoc!, localPickup!];
            if (!isHourlyBooking && localDest) pts.push(localDest);
            fitMapToCoords(pts);
          }, 600);
        }

        // restore in-progress
        if (trip.status === "started") {
          setRideStatus("started");
          rideStatusRef.current = "started";
          setPreviewPickupRoute([]);
          setPreviewDestRoute([]);
          await startBackgroundLocation();
          await startTracking();
          if (initLoc && localPickup) {
            await loadRoute(initLoc, localPickup);
            enterNavMode();
          }
        } else if (trip.status === "arrived") {
          setRideStatus("arrived");
          rideStatusRef.current = "arrived";
          setPreviewPickupRoute([]);
          setPreviewDestRoute([]);
          await startBackgroundLocation();
          await startTracking();
        } else if (trip.status === "ongoing") {
          setRideStatus("ongoing");
          rideStatusRef.current = "ongoing";
          setPreviewPickupRoute([]);
          setPreviewDestRoute([]);
          await startBackgroundLocation();
          await startTracking();

          // For hourly: no destination route
          if (!isHourlyBooking && localDest) {
            const origin = initLoc ?? localPickup;
            if (origin) {
              await loadRoute(origin, localDest);
              enterNavMode();
            }
          } else if (isHourlyBooking) {
            if (driverRef.current && pickupRef.current) {
              await loadRoute(driverRef.current, pickupRef.current);
              enterNavMode();
            }
          }
        }
      } catch (e: any) {
        Alert.alert(
          "Error",
          e?.response?.data?.message ?? "Failed to load booking",
        );
      } finally {
        setLoading(false);
      }
    };
    init();
    return () => {
      stopTracking();
    };
  }, [bookingIdFromParams]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Loading ride details...</Text>
      </View>
    );
  }

  if (!rideResponse) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader title="Ride" backBtn />
        <View style={styles.emptyContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={moderateScale(60)}
            color="#F44336"
          />
          <Text style={styles.emptyTitle}>Booking Not Found</Text>
          <Text style={styles.emptySubtitle}>
            This booking doesn't exist or has been cancelled.
          </Text>
          <TouchableOpacity
            style={styles.goBackButton}
            onPress={() => router.back()}
          >
            <Text style={styles.goBackButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isNavigating = rideStatus === "started" || rideStatus === "ongoing";
  const showPreview = rideStatus === "idle";

  return (
    <SafeAreaView style={styles.container}>
      {!navMode && (
        <CustomHeader title={isHourly ? "Hourly Ride" : "Ride"} backBtn />
      )}

      <View style={styles.mapWrapper}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={{
            latitude: driverLocation?.latitude ?? pickupCoords?.latitude ?? 0,
            longitude:
              driverLocation?.longitude ?? pickupCoords?.longitude ?? 0,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          }}
          showsUserLocation={false}
          showsCompass={!navMode}
          showsScale={!navMode}
          showsBuildings
          showsTraffic={isNavigating}
          pitchEnabled
          rotateEnabled
          onPanDrag={() => {
            if (navMode) {
              setNavMode(false);
              navModeRef.current = false;
            }
          }}
          onMapReady={() => setIsMapReady(true)}
        >
          {driverLocation && (
            <Marker
              coordinate={driverLocation}
              anchor={{ x: 0.5, y: 0.5 }}
              rotation={navMode ? 0 : heading}
              flat
              tracksViewChanges={false}
            >
              <View style={styles.driverArrow}>
                <View style={styles.driverArrowInner} />
              </View>
            </Marker>
          )}

          {pickupCoords && (
            <Marker
              coordinate={pickupCoords}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={false}
            >
              <View style={styles.pickupPin}>
                <View style={styles.pickupPinDot}>
                  <Ionicons
                    name="person"
                    size={moderateScale(14)}
                    color="#fff"
                  />
                </View>
                <View style={styles.pinTail} />
              </View>
            </Marker>
          )}

          {!isHourly && destCoords && hasDestination && (
            <Marker
              coordinate={destCoords}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={false}
            >
              <View style={styles.destPin}>
                <View style={styles.destPinDot}>
                  <Ionicons name="flag" size={moderateScale(14)} color="#fff" />
                </View>
                <View
                  style={[styles.pinTail, { backgroundColor: "#E74C3C" }]}
                />
              </View>
            </Marker>
          )}

          {showPreview && previewPickupRoute.length > 0 && (
            <>
              <Polyline
                coordinates={previewPickupRoute}
                strokeColor="#ffffff"
                strokeWidth={moderateScale(9)}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
              <Polyline
                coordinates={previewPickupRoute}
                strokeColor="#9E9E9E"
                strokeWidth={moderateScale(6)}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
            </>
          )}

          {showPreview && !isHourly && previewDestRoute.length > 0 && (
            <>
              <Polyline
                coordinates={previewDestRoute}
                strokeColor="#ffffff"
                strokeWidth={moderateScale(8)}
                lineDashPattern={[1, 12]}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
              <Polyline
                coordinates={previewDestRoute}
                strokeColor="#757575"
                strokeWidth={moderateScale(5)}
                lineDashPattern={[1, 12]}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
            </>
          )}

          {activeRoute.length > 0 && (
            <>
              <Polyline
                coordinates={activeRoute}
                strokeColor="#FFFFFF"
                strokeWidth={moderateScale(8)}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
              <Polyline
                coordinates={activeRoute}
                strokeColor={rideStatus === "started" ? "#4285F4" : "#F29D38"}
                strokeWidth={moderateScale(3)}
                lineCap="round"
                lineJoin="round"
                geodesic
              />
            </>
          )}
        </MapView>

        {isRouteLoading && (
          <View style={styles.routeLoadingOverlay}>
            <ActivityIndicator size="small" color="#4285F4" />
            <Text style={styles.routeLoadingText}>Loading route...</Text>
          </View>
        )}

        <View style={styles.mapControls}>
          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => {
              if (mapRef.current) {
                mapRef.current.getCamera().then((camera) => {
                  mapRef.current?.animateCamera({
                    ...camera,
                    zoom: (camera.zoom || 15) + 1,
                  });
                });
              }
            }}
          >
            <Ionicons name="add" size={moderateScale(24)} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => {
              if (mapRef.current) {
                mapRef.current.getCamera().then((camera) => {
                  mapRef.current?.animateCamera({
                    ...camera,
                    zoom: (camera.zoom || 15) - 1,
                  });
                });
              }
            }}
          >
            <Ionicons name="remove" size={moderateScale(24)} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => {
              const pts: Coordinate[] = [];
              if (driverLocation) pts.push(driverLocation);
              if (pickupCoords) pts.push(pickupCoords);
              if (!isHourly && destCoords) pts.push(destCoords);
              fitMapToCoords(pts);
            }}
          >
            <Ionicons
              name="map-outline"
              size={moderateScale(20)}
              color="#fff"
            />
          </TouchableOpacity>

          {isNavigating && (
            <TouchableOpacity
              style={[
                styles.mapControlBtn,
                navMode && styles.mapControlBtnActive,
              ]}
              onPress={() => {
                if (navMode) exitNavMode();
                else enterNavMode();
              }}
            >
              <Ionicons
                name={navMode ? "navigate" : "navigate-outline"}
                size={moderateScale(20)}
                color={navMode ? "#4285F4" : "#fff"}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── BOTTOM SHEET ────────────────────────────────────────────────────── */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Trip progress */}
        <View style={styles.tripContainer}>
          {/* Hourly Badge */}
          {isHourly && (
            <View style={styles.hourlyBadge}>
              <Ionicons
                name="time-outline"
                size={moderateScale(16)}
                color="#F29D38"
              />
              <Text style={styles.hourlyBadgeText}>⏱ Hourly Booking</Text>
            </View>
          )}

          <View style={styles.tripRow}>
            <View style={styles.tripLeft}>
              <View
                style={[
                  styles.tripDot,
                  rideStatus !== "idle" && styles.tripDotActive,
                ]}
              />
              <View
                style={[
                  styles.tripLine,
                  (rideStatus === "ongoing" || rideStatus === "completed") &&
                    styles.tripLineActive,
                ]}
              />
            </View>
            <View style={styles.tripRight}>
              <Text
                style={[
                  styles.tripLabel,
                  rideStatus !== "idle" && styles.tripLabelActive,
                ]}
              >
                Pickup
              </Text>
              <Text
                style={[
                  styles.tripAddress,
                  rideStatus !== "idle" && styles.tripAddressActive,
                ]}
                numberOfLines={2}
              >
                {rideResponse.from_location ?? "—"}
              </Text>
              {rideStatus === "started" && (
                <Text style={styles.distanceText}>
                  {Math.round(distToPickup)}m away
                </Text>
              )}
              {rideStatus === "arrived" && (
                <Text style={styles.arrivedText}>
                  Arrived – waiting for passenger
                </Text>
              )}
              {(rideStatus === "ongoing" || rideStatus === "completed") && (
                <Text style={styles.arrivedText}> Passenger onboard</Text>
              )}
            </View>
          </View>

          {!isHourly && (
            <>
              <View style={styles.tripRow}>
                <View style={styles.tripLeft}>
                  <View
                    style={[
                      styles.tripDot,
                      (rideStatus === "ongoing" ||
                        rideStatus === "completed") &&
                        styles.tripDotActive,
                    ]}
                  />
                  {hasDestination && (
                    <View
                      style={[
                        styles.tripLine,
                        rideStatus === "completed" && styles.tripLineActive,
                      ]}
                    />
                  )}
                </View>
                <View style={styles.tripRight}>
                  <Text
                    style={[
                      styles.tripLabel,
                      (rideStatus === "ongoing" ||
                        rideStatus === "completed") &&
                        styles.tripLabelActive,
                    ]}
                  >
                    On Trip
                  </Text>
                  <Text
                    style={[
                      styles.tripAddress,
                      (rideStatus === "ongoing" ||
                        rideStatus === "completed") &&
                        styles.tripAddressActive,
                    ]}
                  >
                    {rideStatus === "ongoing" || rideStatus === "completed"
                      ? "Passenger on board"
                      : "Waiting for pickup"}
                  </Text>
                </View>
              </View>

              {hasDestination && (
                <View style={styles.tripRow}>
                  <View style={styles.tripLeft}>
                    <View
                      style={[
                        styles.tripDot,
                        rideStatus === "completed" && styles.tripDotActive,
                      ]}
                    />
                  </View>
                  <View style={styles.tripRight}>
                    <Text
                      style={[
                        styles.tripLabel,
                        rideStatus === "completed" && styles.tripLabelActive,
                      ]}
                    >
                      Drop Off
                    </Text>
                    <Text
                      style={[
                        styles.tripAddress,
                        rideStatus === "completed" && styles.tripAddressActive,
                      ]}
                      numberOfLines={2}
                    >
                      {rideResponse.to_location ?? "—"}
                    </Text>
                    {rideStatus === "ongoing" && (
                      <Text style={styles.distanceText}>
                        {Math.round(distToDest)}m away
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </>
          )}

          {/* ✅ For hourly: Show "On Trip" status only */}
          {isHourly && rideStatus === "ongoing" && (
            <View style={styles.tripRow}>
              <View style={styles.tripLeft}>
                <View style={[styles.tripDot, styles.tripDotActive]} />
              </View>
              <View style={styles.tripRight}>
                <Text style={[styles.tripLabel, styles.tripLabelActive]}>
                  ⏱ Hourly Ride
                </Text>
                <Text style={[styles.tripAddress, styles.tripAddressActive]}>
                  Passenger on board - No fixed destination
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Passenger + actions */}
        <View style={styles.bottomContainer}>
          <View style={styles.passengerInfo}>
            <View style={styles.passengerAvatar}>
              <Ionicons
                name="person"
                size={moderateScale(24)}
                color="#F29D38"
              />
            </View>
            <View style={styles.passengerDetails}>
              <Text style={styles.passengerName}>
                {rideResponse.user?.name ?? "Passenger"}
              </Text>
            </View>
            <TouchableOpacity style={styles.chatButton} onPress={handleChat}>
              <Ionicons
                name="chatbubble"
                size={moderateScale(18)}
                color="#000"
              />
              <Text style={styles.chatButtonText}>Chat</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statusBadge}>
            <Text style={styles.statusBadgeText}>
              Status: {bookingStatus.toUpperCase() || "PENDING"}
              {isHourly && " ⏱"}
            </Text>
          </View>

          {/* 1️⃣ START RIDE - No API call */}
          {rideStatus === "idle" && (
            <TouchableOpacity
              style={[styles.btn, styles.btnGreen]}
              onPress={handleStartRide}
            >
              <Ionicons name="play" size={moderateScale(22)} color="#fff" />
              <Text style={styles.btnText}>Start Ride</Text>
            </TouchableOpacity>
          )}

          {/* 2️⃣ ARRIVED - API call: status = "arrived" */}
          {rideStatus === "started" &&
            (nearPickup ? (
              <TouchableOpacity
                style={[styles.btn, styles.btnOrange]}
                onPress={handleArrived}
              >
                <Ionicons
                  name="location"
                  size={moderateScale(22)}
                  color="#fff"
                />
                <Text style={styles.btnText}> Reached Pickup</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.infoBox}>
                <Ionicons
                  name="location-outline"
                  size={moderateScale(20)}
                  color="#F29D38"
                />
                <Text style={styles.infoBoxText}>
                  {Math.round(distToPickup)}m to pickup
                </Text>
              </View>
            ))}

          {/*  ONBOARD - API call: status = "ongoing" */}
          {rideStatus === "arrived" && (
            <TouchableOpacity
              style={[styles.btn, styles.btnBlue]}
              onPress={handleOngoing}
            >
              <Ionicons name="person" size={moderateScale(22)} color="#fff" />
              <Text style={styles.btnText}>👤 Passenger Onboard</Text>
            </TouchableOpacity>
          )}

          {/* 4️ COMPLETE - API call: status = "completed" */}
          {rideStatus === "ongoing" &&
            (isHourly ? (
              // Hourly: Direct complete button (no destination check)
              <TouchableOpacity
                style={[styles.btn, styles.btnGreen]}
                onPress={handleCompleted}
              >
                <Ionicons name="flag" size={moderateScale(22)} color="#fff" />
                <Text style={styles.btnText}>🏁 Complete Ride</Text>
              </TouchableOpacity>
            ) : // Point-to-point: Check if near destination
            nearDest ? (
              <TouchableOpacity
                style={[styles.btn, styles.btnGreen]}
                onPress={handleCompleted}
              >
                <Ionicons name="flag" size={moderateScale(22)} color="#fff" />
                <Text style={styles.btnText}>🏁 Complete Ride</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.infoBox}>
                <Ionicons
                  name="car-outline"
                  size={moderateScale(20)}
                  color="#F29D38"
                />
                <Text style={styles.infoBoxText}>
                  {Math.round(distToDest)}m to destination
                </Text>
              </View>
            ))}

          {rideStatus === "completed" && (
            <View style={styles.completedBox}>
              <Ionicons
                name="checkmark-circle"
                size={moderateScale(24)}
                color="#4CAF50"
              />
              <Text style={styles.completedText}>🎉 Ride Completed!</Text>
            </View>
          )}

          {(rideStatus === "started" ||
            rideStatus === "arrived" ||
            rideStatus === "ongoing") && (
            <TouchableOpacity
              style={[
                styles.btn,
                styles.btnRed,
                { marginTop: moderateScale(10) },
              ]}
              onPress={handleStop}
            >
              <Ionicons
                name="stop-circle"
                size={moderateScale(22)}
                color="#fff"
              />
              <Text style={styles.btnText}>Stop Ride</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0A0A0A" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0A0A0A",
  },
  loadingText: {
    color: "#8E8E93",
    marginTop: moderateScale(12),
    fontSize: responsiveFont(14),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: moderateScale(40),
  },
  emptyTitle: {
    color: "#FFF",
    fontSize: responsiveFont(20),
    fontWeight: "700",
    marginTop: moderateScale(16),
  },
  emptySubtitle: {
    color: "#8E8E93",
    fontSize: responsiveFont(14),
    textAlign: "center",
    marginTop: moderateScale(8),
  },
  goBackButton: {
    marginTop: moderateScale(20),
    backgroundColor: "#F29D38",
    paddingHorizontal: moderateScale(30),
    paddingVertical: moderateScale(12),
    borderRadius: moderateScale(12),
  },
  goBackButtonText: {
    color: "#000",
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },
  hourlyBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(242, 157, 56, 0.15)",
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(8),
    marginBottom: moderateScale(8),
    gap: moderateScale(6),
    alignSelf: "flex-start",
  },
  hourlyBadgeText: {
    color: "#F29D38",
    fontSize: responsiveFont(12),
    fontWeight: "600",
  },
  mapWrapper: {
    height: moderateScale(300),
    marginHorizontal: moderateScale(16),
    borderRadius: moderateScale(20),
    overflow: "hidden",
    position: "relative",
    marginTop: moderateScale(12),
  },
  map: { flex: 1, width: "100%" },
  routeLoadingOverlay: {
    position: "absolute",
    top: moderateScale(70),
    left: 0,
    right: 0,
    alignItems: "center",
  },
  routeLoadingText: {
    color: "#4285F4",
    fontSize: responsiveFont(12),
    backgroundColor: "rgba(0,0,0,0.85)",
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(8),
    marginTop: moderateScale(4),
  },
  mapControls: {
    position: "absolute",
    right: moderateScale(12),
    bottom: moderateScale(20),
    gap: moderateScale(8),
  },
  mapControlBtn: {
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
    backgroundColor: "rgba(28,28,30,0.95)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: moderateScale(2) },
    shadowOpacity: 0.3,
    shadowRadius: moderateScale(4),
  },
  mapControlBtnActive: {
    borderColor: "#4285F4",
    backgroundColor: "rgba(66, 133, 244, 0.2)",
  },
  driverArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: moderateScale(10),
    borderRightWidth: moderateScale(10),
    borderBottomWidth: moderateScale(22),
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "#4285F4",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: moderateScale(2) },
    shadowOpacity: 0.5,
    shadowRadius: moderateScale(4),
    elevation: 6,
  },
  driverArrowInner: {
    position: "absolute",
    top: moderateScale(4),
    left: moderateScale(-6),
    width: 0,
    height: 0,
    borderLeftWidth: moderateScale(6),
    borderRightWidth: moderateScale(6),
    borderBottomWidth: moderateScale(13),
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: "#ffffff",
    opacity: 0.6,
  },
  pickupPin: { alignItems: "center" },
  pickupPinDot: {
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    backgroundColor: "#F29D38",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
    elevation: 4,
  },
  destPin: { alignItems: "center" },
  destPinDot: {
    width: moderateScale(32),
    height: moderateScale(32),
    borderRadius: moderateScale(16),
    backgroundColor: "#E74C3C",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
    elevation: 4,
  },
  pinTail: {
    width: moderateScale(3),
    height: moderateScale(10),
    backgroundColor: "#F29D38",
    borderBottomLeftRadius: moderateScale(2),
    borderBottomRightRadius: moderateScale(2),
  },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: moderateScale(30) },
  tripContainer: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(14),
    padding: moderateScale(16),
    marginHorizontal: moderateScale(12),
    marginTop: moderateScale(12),
    marginBottom: moderateScale(8),
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  tripRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: moderateScale(4),
  },
  tripLeft: {
    alignItems: "center",
    width: moderateScale(20),
    marginRight: moderateScale(12),
  },
  tripDot: {
    width: moderateScale(14),
    height: moderateScale(14),
    borderRadius: moderateScale(7),
    backgroundColor: "#333",
    borderWidth: 2,
    borderColor: "#444",
  },
  tripDotActive: {
    backgroundColor: "#F29D38",
    borderColor: "#F29D38",
  },
  tripLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#333",
    minHeight: moderateScale(20),
    marginTop: moderateScale(4),
  },
  tripLineActive: { backgroundColor: "#F29D38" },
  tripRight: { flex: 1, paddingBottom: moderateScale(6) },
  tripLabel: {
    color: "#666",
    fontSize: responsiveFont(12),
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tripLabelActive: { color: "#FFF" },
  tripAddress: {
    color: "#666",
    fontSize: responsiveFont(13),
    marginTop: moderateScale(2),
    lineHeight: moderateScale(18),
  },
  tripAddressActive: { color: "#FFF" },
  distanceText: {
    color: "#F29D38",
    fontSize: responsiveFont(12),
    marginTop: moderateScale(2),
  },
  arrivedText: {
    color: "#4CAF50",
    fontSize: responsiveFont(12),
    fontWeight: "600",
    marginTop: moderateScale(2),
  },
  bottomContainer: {
    paddingHorizontal: moderateScale(16),
    paddingTop: moderateScale(12),
    paddingBottom: moderateScale(20),
  },
  passengerInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    padding: moderateScale(12),
    marginBottom: moderateScale(12),
    borderWidth: 1,
    borderColor: "#222",
  },
  passengerAvatar: {
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
    backgroundColor: "#2A2A2A",
    justifyContent: "center",
    alignItems: "center",
  },
  passengerDetails: { flex: 1, marginLeft: moderateScale(12) },
  passengerName: {
    color: "#FFF",
    fontSize: responsiveFont(15),
    fontWeight: "600",
  },
  chatButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F29D38",
    paddingHorizontal: moderateScale(14),
    paddingVertical: moderateScale(8),
    borderRadius: moderateScale(20),
    gap: moderateScale(4),
  },
  chatButtonText: {
    color: "#000",
    fontSize: responsiveFont(13),
    fontWeight: "600",
  },
  statusBadge: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(8),
    padding: moderateScale(8),
    marginBottom: moderateScale(12),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  statusBadgeText: {
    color: "#F29D38",
    fontSize: responsiveFont(13),
    fontWeight: "600",
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
    gap: moderateScale(8),
    marginBottom: moderateScale(6),
  },
  btnText: {
    color: "#fff",
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },
  btnGreen: { backgroundColor: "#4CAF50" },
  btnOrange: { backgroundColor: "#F29D38" },
  btnBlue: { backgroundColor: "#2196F3" },
  btnRed: { backgroundColor: "#E74C3C" },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A1A1A",
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
    gap: moderateScale(8),
    borderWidth: 1,
    borderColor: "#2A2A2A",
    marginBottom: moderateScale(6),
  },
  infoBoxText: {
    color: "#888",
    fontSize: responsiveFont(14),
    fontWeight: "500",
  },
  completedBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A2A1A",
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
    gap: moderateScale(8),
    borderWidth: 1,
    borderColor: "#2A4A2A",
  },
  completedText: {
    color: "#4CAF50",
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },
});

export default Booking;
