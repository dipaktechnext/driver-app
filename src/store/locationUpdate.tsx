import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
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
// ✅ FIREBASE IMPORTS
import { get, ref, set } from "firebase/database";
import { realTimeDb } from "../../firebase";
// ✅ IMPORT BACKGROUND LOCATION HELPERS
import {
  startBackgroundLocation,
  stopBackgroundLocation,
  updateDriverCache,
} from "../../locationTask";
const { width, height } = Dimensions.get("window");
const GOOGLE_MAPS_API_KEY = "AIzaSyDZMPwuTtTXazrUOsqV2Q3W-zs8Ed2SUM8";
interface Coordinate {
  latitude: number;
  longitude: number;
}
type RideStatus =
  | "idle"
  | "started"
  | "picked_up"
  | "ongoing"
  | "paused"
  | "completed";

// Geocode function
const geocodeAddress = async (address: string): Promise<Coordinate | null> => {
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_MAPS_API_KEY}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === "OK" && data.results && data.results.length > 0) {
      const location = data.results[0].geometry.location;
      return {
        latitude: location.lat,
        longitude: location.lng,
      };
    }
    return null;
  } catch (error) {
    console.log("Geocoding error:", error);
    return null;
  }
};

// Decode polyline
const decodePolyline = (encoded: string): Coordinate[] => {
  let points: Coordinate[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }
  return points;
};

const Booking = () => {
  const params = useLocalSearchParams();
  const bookingIdFromParams = params.bookingId as string;
  const mapRef = useRef<MapView | null>(null);
  const [rideResponse, setRideResponse] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTracking, setIsTracking] = useState(false);
  const [rideStatus, setRideStatus] = useState<RideStatus>("idle");
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [heading, setHeading] = useState<number>(0);
  const [isMapReady, setIsMapReady] = useState(false);
  const [shouldFollowDriver, setShouldFollowDriver] = useState(true);
  const [bookingStatus, setBookingStatus] = useState<string>("");
  const [driverId, setDriverId] = useState<string>("");

  const [driverLocation, setDriverLocation] = useState<Coordinate | null>(null);
  const [pickupCoords, setPickupCoords] = useState<Coordinate | null>(null);
  const [destCoords, setDestCoords] = useState<Coordinate | null>(null);

  // Routes
  const [driverToPickupRoute, setDriverToPickupRoute] = useState<Coordinate[]>(
    [],
  );
  const [pickupToDestRoute, setPickupToDestRoute] = useState<Coordinate[]>([]);
  const [isRouteLoading, setIsRouteLoading] = useState(false);

  // ROUTE CONTROL STATES
  const [showDriverToPickupRoute, setShowDriverToPickupRoute] = useState(false);
  const [showPickupToDestRoute, setShowPickupToDestRoute] = useState(false);
  const [isTripStarted, setIsTripStarted] = useState(false);
  const [hasArrivedAtPickup, setHasArrivedAtPickup] = useState(false);
  const [isOngoing, setIsOngoing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // BUTTON VISIBILITY STATES
  const [showArrivedButton, setShowArrivedButton] = useState(false);
  const [showOngoingButton, setShowOngoingButton] = useState(false);
  const [showRideStartedButton, setShowRideStartedButton] = useState(true);
  const [showPauseButton, setShowPauseButton] = useState(false);
  const [showResumeButton, setShowResumeButton] = useState(false);

  // DISTANCE STATES
  const [distanceToPickup, setDistanceToPickup] = useState<number>(0);
  const [distanceToDestination, setDistanceToDestination] = useState<number>(0);
  const [isNearPickup, setIsNearPickup] = useState(false);
  const [isNearDestination, setIsNearDestination] = useState(false);

  const lastSyncedLocation = useRef<Coordinate | null>(null);
  const lastDestSyncedLocation = useRef<Coordinate | null>(null);
  const lastLocationRef = useRef<Coordinate | null>(null);
  const routeSyncTimeout = useRef<NodeJS.Timeout | null>(null);
  const totalDistanceRef = useRef<number>(0);
  const isFirstLoad = useRef(true);
  const hasFittedBounds = useRef(false);
  const watchId = useRef<any>(null);
  const driverIdRef = useRef<string>("");
  const pickupCoordsRef = useRef<Coordinate | null>(null);
  const routeFetchCount = useRef<number>(0);

  // ✅ CONSTANTS
  const ARRIVAL_THRESHOLD = 50; // 50 meters

  // ✅ Check if destination exists
  const hasDestination =
    destCoords !== null &&
    rideResponse[0]?.to_location !== null &&
    rideResponse[0]?.to_location !== "";

  // FETCH ROUTE FROM GOOGLE MAPS
  const fetchRoute = async (
    origin: Coordinate,
    destination: Coordinate,
  ): Promise<Coordinate[]> => {
    try {
      routeFetchCount.current += 1;
      console.log(`🔄 Fetching route #${routeFetchCount.current}`);

      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&mode=driving&key=${GOOGLE_MAPS_API_KEY}`;

      const response = await fetch(url);
      const resData = await response.json();

      if (
        resData.status === "OK" &&
        resData.routes?.[0]?.overview_polyline?.points
      ) {
        const points = resData.routes[0].overview_polyline.points;
        return decodePolyline(points);
      }
      return [];
    } catch (err) {
      console.log("Route fetch error:", err);
      return [];
    }
  };

  // GET PREVIOUS LOCATION FROM FIREBASE
  const getPreviousLocation = async (
    driverId: string,
  ): Promise<Coordinate | null> => {
    try {
      const driverRef = ref(realTimeDb, `active_drivers/${driverId}`);
      const snapshot = await get(driverRef);

      if (snapshot.exists()) {
        const data = snapshot.val();
        const now = Date.now();
        const timestamp = data.timestamp || 0;
        const timeDiff = now - timestamp;

        if (timeDiff > 30 * 60 * 1000) {
          console.log("⏰ Location is too old, ignoring");
          return null;
        }

        return {
          latitude: data.latitude,
          longitude: data.longitude,
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting previous location:", error);
      return null;
    }
  };

  // ✅ SEND LOCATION TO FIREBASE - FIXED with booking_id
  const sendLocationToFirebase = async (location: Coordinate) => {
    try {
      let id = driverIdRef.current;

      if (!id) {
        const userInfoRaw = await AsyncStorage.getItem("user_info");
        if (userInfoRaw) {
          const parsedData = JSON.parse(userInfoRaw);
          const userObj = parsedData?.user || parsedData;
          if (userObj?.id) {
            id = userObj.id.toString();
            driverIdRef.current = id;
            setDriverId(id);
            updateDriverCache(id);
          }
        }
        if (!id) return;
      }

      const bookingId = rideResponse[0]?.id?.toString() || "";

      const driverRef = ref(realTimeDb, `active_drivers/${id}`);
      await set(driverRef, {
        latitude: location.latitude,
        longitude: location.longitude,
        timestamp: Date.now(),
        status: isPaused ? "paused" : "active",
        booking_id: bookingId, // ✅ FIXED: booking_id properly set
        updated_at: new Date().toISOString(),
      });

      console.log(
        `🔥 Location sent to Firebase for driver ${id}, booking ${bookingId}`,
      );
    } catch (error) {
      console.error("Firebase send error:", error);
    }
  };

  // ✅ CHECK DISTANCES
  const checkDistances = (currentLocation: Coordinate) => {
    if (pickupCoords) {
      const distToPickup = getDistance(currentLocation, pickupCoords);
      setDistanceToPickup(distToPickup);
      setIsNearPickup(distToPickup <= ARRIVAL_THRESHOLD);
    }

    if (destCoords) {
      const distToDest = getDistance(currentLocation, destCoords);
      setDistanceToDestination(distToDest);
      setIsNearDestination(distToDest <= ARRIVAL_THRESHOLD);
    }
  };

  // START REAL GPS TRACKING
  const startRealTracking = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        ToastAndroid.show("Location permission denied", ToastAndroid.SHORT);
        return;
      }

      watchId.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 5,
        },
        async (location) => {
          const currentLocation = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          };

          setDriverLocation(currentLocation);
          setHeading(location.coords.heading || 0);

          checkDistances(currentLocation);

          // ✅ Always send to Firebase, even if paused (but with paused status)
          await sendLocationToFirebase(currentLocation);

          if (lastLocationRef.current && !isPaused) {
            const dist = getDistance(lastLocationRef.current, currentLocation);
            totalDistanceRef.current += dist;
            setTotalDistance(totalDistanceRef.current);
          }
          lastLocationRef.current = currentLocation;
        },
      );

      console.log("Location tracking started");
    } catch (error) {
      console.error("Error starting tracking:", error);
    }
  };

  // STOP REAL TRACKING
  const stopRealTracking = async () => {
    if (watchId.current) {
      try {
        await watchId.current.remove();
        watchId.current = null;
        console.log("Location tracking stopped");
      } catch (error) {
        console.error("Error stopping tracking:", error);
      }
    }
    lastLocationRef.current = null;
  };

  // ZOOM TO DRIVER
  const zoomToDriver = () => {
    if (mapRef.current && driverLocation) {
      setShouldFollowDriver(true);
      mapRef.current.animateCamera(
        {
          center: {
            latitude: driverLocation.latitude,
            longitude: driverLocation.longitude,
          },
          zoom: 18,
          heading: heading || 0,
        },
        { duration: 800 },
      );
    }
  };

  // FIT MAP TO ALL LOCATIONS
  const fitMapToLocations = () => {
    if (!mapRef.current) return;
    setShouldFollowDriver(false);

    const bounds: Coordinate[] = [];
    if (driverLocation) bounds.push(driverLocation);
    if (pickupCoords) bounds.push(pickupCoords);
    if (destCoords) bounds.push(destCoords);

    if (bounds.length === 0) return;

    try {
      mapRef.current.fitToCoordinates(bounds, {
        edgePadding: { top: 80, right: 40, bottom: 80, left: 40 },
        animated: true,
      });
      hasFittedBounds.current = true;
    } catch (error) {
      console.log("Fit map error:", error);
    }
  };

  // ✅ FETCH PICKUP TO DESTINATION ROUTE (Initial)
  const fetchPickupToDestRoute = async () => {
    if (pickupCoords && destCoords) {
      const route = await fetchRoute(pickupCoords, destCoords);
      if (route.length > 0) {
        setPickupToDestRoute(route);
        console.log("✅ Initial destination route loaded");
      }
    }
  };

  // ✅ FETCH DRIVER TO DESTINATION ROUTE (Real-time)
  const fetchDriverToDestRoute = async () => {
    if (driverLocation && destCoords) {
      const route = await fetchRoute(driverLocation, destCoords);
      if (route.length > 0) {
        setPickupToDestRoute(route);
        console.log("🔄 Real-time destination route updated");
      }
    }
  };

  // SYNC ROUTES - Driver to Pickup
  const syncRoutes = async () => {
    if (
      isTripStarted &&
      !hasArrivedAtPickup &&
      driverLocation &&
      pickupCoords &&
      !isPaused
    ) {
      setIsRouteLoading(true);
      try {
        if (routeSyncTimeout.current) {
          clearTimeout(routeSyncTimeout.current);
          routeSyncTimeout.current = null;
        }

        const route = await fetchRoute(driverLocation, pickupCoords);
        if (route.length > 0) {
          setDriverToPickupRoute(route);
          console.log("Driver → Pickup route updated");
        }

        lastSyncedLocation.current = driverLocation;

        if (isFirstLoad.current) {
          isFirstLoad.current = false;
          setTimeout(() => {
            fitMapToLocations();
          }, 500);
        }
      } catch (error) {
        console.log("Route sync error:", error);
      } finally {
        setTimeout(() => {
          setIsRouteLoading(false);
        }, 300);
      }
    }
  };

  // UPDATE BOOKING STATUS API
  const updateBookingStatus = async (status: string, notes?: string) => {
    try {
      const token = await AsyncStorage.getItem("access_token");
      if (!token) {
        console.log("No access token found");
        return false;
      }

      const bookingId = rideResponse[0]?.id;
      if (!bookingId) {
        console.log("No booking ID found");
        return false;
      }

      const payload: any = {
        booking_id: bookingId.toString(),
        status: status,
      };

      if (notes) {
        payload.notes = notes;
      }

      console.log("Updating status:", payload);

      const response = await apiClient.post("booking-status-update", payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      console.log("Booking status updated:", response.data);
      setBookingStatus(status);
      return true;
    } catch (error: any) {
      console.log(
        "Error updating booking status:",
        error?.response?.data?.message || error.message,
      );
      ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
      return false;
    }
  };

  // HANDLE RIDE STARTED
  const handleRideStarted = async () => {
    try {
      const success = await updateBookingStatus("started");
      if (!success) {
        ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
        return;
      }

      const bgStarted = await startBackgroundLocation();
      if (!bgStarted) {
        Alert.alert("Error", "Failed to start background tracking");
        return;
      }

      setIsTripStarted(true);
      setShowDriverToPickupRoute(true);
      setShowRideStartedButton(false);
      setShowArrivedButton(false);
      setShowPauseButton(true);
      setRideStatus("started");

      await startRealTracking();

      if (driverLocation && pickupCoords) {
        const route = await fetchRoute(driverLocation, pickupCoords);
        if (route.length > 0) {
          setDriverToPickupRoute(route);
        }
      }

      ToastAndroid.show(
        "🚗 Trip Started! Heading to pickup...",
        ToastAndroid.SHORT,
      );
    } catch (error) {
      console.error("Error starting ride:", error);
      ToastAndroid.show("Failed to start ride", ToastAndroid.SHORT);
    }
  };

  // HANDLE ARRIVED AT PICKUP
  const handleArrivedAtPickup = async () => {
    if (!isNearPickup) {
      ToastAndroid.show(
        "📍 Please reach the pickup location first",
        ToastAndroid.LONG,
      );
      return;
    }

    try {
      const success = await updateBookingStatus("arrived");
      if (!success) {
        ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
        return;
      }

      setHasArrivedAtPickup(true);
      setShowDriverToPickupRoute(false);
      setDriverToPickupRoute([]);
      setShowArrivedButton(false);
      setShowOngoingButton(true);
      setShowPauseButton(false);
      setRideStatus("picked_up");

      ToastAndroid.show(
        "✅ Arrived at pickup! Tap 'Passenger Onboard' when passenger is in car.",
        ToastAndroid.LONG,
      );
    } catch (error) {
      console.error("Error in arrived:", error);
      ToastAndroid.show("Error updating status", ToastAndroid.SHORT);
    }
  };

  // HANDLE ONGOING - Passenger onboard
  const handleOngoing = async () => {
    try {
      const success = await updateBookingStatus("ongoing");
      if (!success) {
        ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
        return;
      }

      setIsOngoing(true);
      setShowOngoingButton(false);
      setShowDriverToPickupRoute(false);
      setDriverToPickupRoute([]);
      setShowPauseButton(true);
      setRideStatus("ongoing");

      // ✅ Only show destination route if destination exists
      if (hasDestination) {
        setShowPickupToDestRoute(true);
        await fetchPickupToDestRoute();
        ToastAndroid.show(
          "🚶 Passenger onboard! Heading to destination...",
          ToastAndroid.LONG,
        );
      } else {
        setShowPickupToDestRoute(false);
        ToastAndroid.show(
          "🚶 Passenger onboard! Ask passenger for destination.",
          ToastAndroid.LONG,
        );
      }

      setTimeout(() => {
        fitMapToLocations();
      }, 300);
    } catch (error) {
      console.error("Error in ongoing:", error);
      ToastAndroid.show("Error updating status", ToastAndroid.SHORT);
    }
  };

  // ✅ HANDLE PAUSE RIDE - FIXED: Send location with paused status
  const handlePauseRide = async () => {
    try {
      setIsPaused(true);
      setShowPauseButton(false);
      setShowResumeButton(true);
      setRideStatus("paused");

      // ✅ Send paused status to Firebase
      if (driverLocation) {
        await sendLocationToFirebase(driverLocation);
      }

      ToastAndroid.show("⏸️ Ride Paused", ToastAndroid.SHORT);
    } catch (error) {
      console.error("Error pausing ride:", error);
      ToastAndroid.show("Failed to pause ride", ToastAndroid.SHORT);
    }
  };

  // ✅ HANDLE RESUME RIDE - FIXED: Send location with active status
  const handleResumeRide = async () => {
    try {
      setIsPaused(false);
      setShowPauseButton(true);
      setShowResumeButton(false);
      setRideStatus(isOngoing ? "ongoing" : "started");

      // ✅ Send active status to Firebase
      if (driverLocation) {
        await sendLocationToFirebase(driverLocation);
      }

      ToastAndroid.show("▶️ Ride Resumed", ToastAndroid.SHORT);
    } catch (error) {
      console.error("Error resuming ride:", error);
      ToastAndroid.show("Failed to resume ride", ToastAndroid.SHORT);
    }
  };

  // HANDLE DESTINATION REACHED
  const handleReachedDestination = async () => {
    if (!isNearDestination) {
      ToastAndroid.show("Please Reach at your location", ToastAndroid.LONG);
      return;
    }

    try {
      const success = await updateBookingStatus("completed");
      if (!success) {
        ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
        return;
      }

      setRideStatus("completed");
      setShowPickupToDestRoute(false);
      setShowPauseButton(false);
      setShowResumeButton(false);

      ToastAndroid.show(
        "🎉 Destination reached! Ride completed.",
        ToastAndroid.LONG,
      );

      setTimeout(() => {
        handleEndRide();
      }, 2000);
    } catch (error) {
      console.error("Error in destination reached:", error);
      ToastAndroid.show("Error updating status", ToastAndroid.SHORT);
    }
  };

  // HANDLE END RIDE
  const handleEndRide = async () => {
    try {
      await stopBackgroundLocation();

      setIsTracking(false);
      setRideStatus("completed");
      setHasArrivedAtPickup(false);
      setIsOngoing(false);
      setIsTripStarted(false);
      setIsPaused(false);
      setShouldFollowDriver(false);
      setShowDriverToPickupRoute(false);
      setShowPickupToDestRoute(false);
      setShowPauseButton(false);
      setShowResumeButton(false);

      await stopRealTracking();

      setDriverToPickupRoute([]);
      setPickupToDestRoute([]);
      setTotalDistance(0);
      totalDistanceRef.current = 0;

      ToastAndroid.show("Ride ended successfully!", ToastAndroid.SHORT);
      Alert.alert(
        "✅ Ride Completed",
        "The ride has been completed successfully.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    } catch (error) {
      console.error("Error ending ride:", error);
      Alert.alert("Error", "Failed to end ride");
    }
  };

  // HANDLE CHAT
  const handleChat = () => {
    const passenger = rideResponse[0]?.user;
    const booking = rideResponse[0];

    if (!passenger) {
      Alert.alert("Error", "Passenger information not available");
      return;
    }

    router.push({
      pathname: "/chatting",
      params: {
        passenger: JSON.stringify({
          id: passenger.id,
          name: passenger.name,
          phone: passenger.phone,
        }),
        booking: JSON.stringify({
          id: booking.id,
          from_location: booking.from_location,
          to_location: booking.to_location,
          driver_id: booking.driver_id,
        }),
        driverId: String(booking.driver_id),
      },
    });
  };

  // ✅ FETCH BOOKING DATA
  useEffect(() => {
    const getRideInfo = async () => {
      setLoading(true);
      try {
        const token = await AsyncStorage.getItem("access_token");
        if (!token) {
          setLoading(false);
          return;
        }

        const userInfoRaw = await AsyncStorage.getItem("user_info");
        let driverId = "";
        if (userInfoRaw) {
          const parsedData = JSON.parse(userInfoRaw);
          const userObj = parsedData?.user || parsedData;
          if (userObj?.id) {
            driverId = userObj.id.toString();
            driverIdRef.current = driverId;
            setDriverId(driverId);
            updateDriverCache(driverId);
          }
        }

        let initialCoords: Coordinate | null = null;
        if (driverId) {
          const prevLocation = await getPreviousLocation(driverId);
          if (prevLocation) {
            initialCoords = prevLocation;
            setDriverLocation(initialCoords);
            lastLocationRef.current = initialCoords;
          }
        }

        if (!initialCoords) {
          try {
            const { status } =
              await Location.requestForegroundPermissionsAsync();
            if (status === "granted") {
              const currentPosition = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              });
              initialCoords = {
                latitude: currentPosition.coords.latitude,
                longitude: currentPosition.coords.longitude,
              };
              setDriverLocation(initialCoords);
              lastLocationRef.current = initialCoords;
            }
          } catch (locationError) {
            console.log("Location error:", locationError);
          }
        }

        const response = await apiClient.post(
          "bookings",
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        const bookingData = response.data?.data || [];
        let activeTrip = null;
        if (bookingIdFromParams) {
          activeTrip = bookingData.find(
            (b: any) => b.id.toString() === bookingIdFromParams.toString(),
          );
        } else {
          activeTrip = bookingData[0];
        }

        if (!activeTrip && bookingIdFromParams) {
          Alert.alert("Error", "Booking not found");
          setLoading(false);
          return;
        }

        setRideResponse(activeTrip ? [activeTrip] : []);
        setBookingStatus(activeTrip?.status || "");

        if (activeTrip) {
          if (activeTrip?.from_location) {
            const pickupGeo = await geocodeAddress(activeTrip.from_location);
            if (pickupGeo) {
              setPickupCoords(pickupGeo);
              pickupCoordsRef.current = pickupGeo;
            } else if (initialCoords) {
              const fallback = {
                latitude: initialCoords.latitude + 0.005,
                longitude: initialCoords.longitude + 0.005,
              };
              setPickupCoords(fallback);
              pickupCoordsRef.current = fallback;
            }
          }

          if (activeTrip?.to_location) {
            const destGeo = await geocodeAddress(activeTrip.to_location);
            if (destGeo) {
              setDestCoords(destGeo);
            } else if (initialCoords) {
              setDestCoords({
                latitude: initialCoords.latitude + 0.01,
                longitude: initialCoords.longitude + 0.01,
              });
            }
          }

          if (activeTrip.status === "ongoing") {
            setRideStatus("ongoing");
            setIsTracking(true);
            setIsTripStarted(true);
            setIsOngoing(true);
            if (hasDestination) {
              setShowPickupToDestRoute(true);
            }
            setShowRideStartedButton(false);
            setShowArrivedButton(false);
            setShowOngoingButton(false);
            setShowPauseButton(true);

            await startBackgroundLocation();
            await startRealTracking();

            if (pickupCoords && destCoords) {
              const route = await fetchRoute(pickupCoords, destCoords);
              if (route.length > 0) {
                setPickupToDestRoute(route);
              }
            }
          } else if (
            activeTrip.status === "arrived" ||
            activeTrip.status === "picked_up"
          ) {
            setRideStatus("picked_up");
            setHasArrivedAtPickup(true);
            setShowArrivedButton(false);
            setShowOngoingButton(true);
            setShowPauseButton(false);
          } else if (activeTrip.status === "started") {
            setRideStatus("started");
            setIsTripStarted(true);
            setShowDriverToPickupRoute(true);
            setShowRideStartedButton(false);
            setShowArrivedButton(false);
            setShowPauseButton(true);

            await startBackgroundLocation();
            await startRealTracking();

            if (initialCoords && pickupCoords) {
              const route = await fetchRoute(initialCoords, pickupCoords);
              if (route.length > 0) {
                setDriverToPickupRoute(route);
              }
            }
          }
        }
      } catch (error: any) {
        console.error("Error:", error);
        Alert.alert(
          "Error",
          error?.response?.data?.message || "Failed to load booking",
        );
      } finally {
        setLoading(false);
      }
    };

    getRideInfo();
  }, [bookingIdFromParams]);

  // Keep pickupCoordsRef in sync
  useEffect(() => {
    pickupCoordsRef.current = pickupCoords;
  }, [pickupCoords]);

  // ✅ Show arrived button when near pickup
  useEffect(() => {
    if (isTripStarted && !hasArrivedAtPickup && isNearPickup) {
      setShowArrivedButton(true);
    } else {
      setShowArrivedButton(false);
    }
  }, [isNearPickup, isTripStarted, hasArrivedAtPickup]);

  // ✅ Route sync - Driver to Pickup
  useEffect(() => {
    if (
      isTripStarted &&
      !hasArrivedAtPickup &&
      driverLocation &&
      pickupCoords &&
      !isPaused
    ) {
      if (!lastSyncedLocation.current) {
        syncRoutes();
        return;
      }

      try {
        const movedMeters = getDistance(
          driverLocation,
          lastSyncedLocation.current,
        );
        if (movedMeters > 20) {
          syncRoutes();
        }
      } catch (e) {
        console.log("Distance check error:", e);
      }
    }
  }, [
    driverLocation,
    pickupCoords,
    hasArrivedAtPickup,
    isTripStarted,
    isPaused,
  ]);

  // ✅ REAL-TIME DESTINATION ROUTE UPDATE (Only if destination exists)
  useEffect(() => {
    if (
      isOngoing &&
      rideStatus === "ongoing" &&
      driverLocation &&
      destCoords &&
      !isPaused &&
      hasDestination
    ) {
      if (!lastDestSyncedLocation.current) {
        fetchDriverToDestRoute();
        lastDestSyncedLocation.current = driverLocation;
        return;
      }

      try {
        const movedMeters = getDistance(
          driverLocation,
          lastDestSyncedLocation.current,
        );
        if (movedMeters > 20) {
          fetchDriverToDestRoute();
          lastDestSyncedLocation.current = driverLocation;
        }
      } catch (e) {
        console.log("Distance check error:", e);
      }
    }
  }, [
    driverLocation,
    destCoords,
    isOngoing,
    rideStatus,
    isPaused,
    hasDestination,
  ]);

  // ✅ Follow driver with heading
  useEffect(() => {
    if (
      shouldFollowDriver &&
      mapRef.current &&
      driverLocation &&
      isTracking &&
      rideStatus !== "completed" &&
      isMapReady
    ) {
      try {
        mapRef.current.animateCamera(
          {
            center: {
              latitude: driverLocation.latitude,
              longitude: driverLocation.longitude,
            },
            zoom: 18,
            heading: heading || 0,
          },
          { duration: 500 },
        );
      } catch (cameraError) {
        console.log("Camera animation error:", cameraError);
      }
    }
  }, [
    driverLocation?.latitude,
    driverLocation?.longitude,
    isTracking,
    rideStatus,
    heading,
    shouldFollowDriver,
    isMapReady,
  ]);

  // Cleanup
  useEffect(() => {
    return () => {
      stopRealTracking();
      if (routeSyncTimeout.current) {
        clearTimeout(routeSyncTimeout.current);
      }
    };
  }, []);

  // LOADING STATE
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.primary} size={"large"} />
        <Text style={styles.loadingText}>Loading ride details...</Text>
      </View>
    );
  }

  if (rideResponse.length === 0 && bookingIdFromParams) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader title="Ride" backBtn={true} />
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={60} color="#F44336" />
          <Text style={styles.emptyTitle}>Booking Not Found</Text>
          <Text style={styles.emptySubtitle}>
            The booking you're looking for doesn't exist or has been cancelled.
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

  // MAIN RENDER
  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Ride" backBtn={true} />

      {rideResponse.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="car-outline" size={60} color="#333" />
          <Text style={styles.emptyText}>No active trips available</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Trip Status */}
          <View style={styles.tripContainer}>
            {/* Pickup - Always Show */}
            <View style={styles.tripRow}>
              <View style={styles.tripLeft}>
                <View
                  style={[
                    styles.tripDot,
                    (rideStatus === "started" ||
                      rideStatus === "picked_up" ||
                      rideStatus === "ongoing" ||
                      rideStatus === "completed") &&
                      styles.tripDotActive,
                  ]}
                />
                {(rideStatus === "started" ||
                  rideStatus === "picked_up" ||
                  rideStatus === "ongoing") && (
                  <View
                    style={[
                      styles.tripLine,
                      (rideStatus === "picked_up" ||
                        rideStatus === "ongoing" ||
                        rideStatus === "completed") &&
                        styles.tripLineActive,
                    ]}
                  />
                )}
              </View>
              <View style={styles.tripRight}>
                <Text
                  style={[
                    styles.tripLabel,
                    (rideStatus === "started" ||
                      rideStatus === "picked_up" ||
                      rideStatus === "ongoing" ||
                      rideStatus === "completed") &&
                      styles.tripLabelActive,
                  ]}
                >
                  Pickup
                </Text>
                <Text
                  style={[
                    styles.tripAddress,
                    (rideStatus === "started" ||
                      rideStatus === "picked_up" ||
                      rideStatus === "ongoing" ||
                      rideStatus === "completed") &&
                      styles.tripAddressActive,
                  ]}
                  numberOfLines={2}
                >
                  {rideResponse[0]?.from_location || "Loading..."}
                </Text>
                {rideStatus === "started" && (
                  <Text style={styles.distanceText}>
                    📍 {Math.round(distanceToPickup)}m away
                  </Text>
                )}
                {rideStatus === "picked_up" && (
                  <Text style={styles.arrivedText}>✅ Arrived at pickup</Text>
                )}
                {rideStatus === "ongoing" && (
                  <Text style={styles.arrivedText}>
                    {hasDestination
                      ? "✅ Passenger onboard"
                      : "🚶 Passenger onboard"}
                  </Text>
                )}
                {rideStatus === "paused" && (
                  <Text style={styles.pausedText}>⏸️ Paused</Text>
                )}
              </View>
            </View>

            {/* On Trip - Always Show */}
            <View style={styles.tripRow}>
              <View style={styles.tripLeft}>
                <View
                  style={[
                    styles.tripDot,
                    (rideStatus === "ongoing" || rideStatus === "completed") &&
                      styles.tripDotActive,
                  ]}
                />
                {rideStatus === "ongoing" && (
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
                    (rideStatus === "ongoing" || rideStatus === "completed") &&
                      styles.tripLabelActive,
                  ]}
                >
                  On Trip
                </Text>
                <Text
                  style={[
                    styles.tripAddress,
                    (rideStatus === "ongoing" || rideStatus === "completed") &&
                      styles.tripAddressActive,
                  ]}
                >
                  {rideStatus === "ongoing" || rideStatus === "completed"
                    ? "Passenger on board 🚗"
                    : "Waiting for pickup"}
                </Text>
              </View>
            </View>

            {/* Drop Off - Only Show if Destination Exists */}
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
                    {rideResponse[0]?.to_location || "Loading..."}
                  </Text>
                  {(rideStatus === "ongoing" || rideStatus === "started") && (
                    <Text style={styles.distanceText}>
                      📍 {Math.round(distanceToDestination)}m away
                    </Text>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* Map */}
          <View style={styles.mapContainer}>
            <MapView
              ref={mapRef}
              provider={PROVIDER_GOOGLE}
              style={styles.map}
              initialRegion={{
                latitude:
                  driverLocation?.latitude || pickupCoords?.latitude || 0,
                longitude:
                  driverLocation?.longitude || pickupCoords?.longitude || 0,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              }}
              showsUserLocation={false}
              showsMyLocationButton={false}
              showsCompass={true}
              showsScale={true}
              showsBuildings={true}
              showsTraffic={true}
              zoomEnabled={true}
              zoomControlEnabled={true}
              onMapReady={() => {
                setIsMapReady(true);
                setTimeout(() => {
                  if (!hasFittedBounds.current) {
                    fitMapToLocations();
                  }
                }, 500);
              }}
            >
              {/* Driver Marker */}
              {driverLocation && driverLocation.latitude && (
                <Marker
                  key="driver-marker"
                  coordinate={driverLocation}
                  anchor={{ x: 0.5, y: 0.5 }}
                  rotation={heading || 0}
                  flat={true}
                >
                  <View style={styles.driverMarkerWrapper}>
                    <View
                      style={[
                        styles.driverMarker,
                        isTracking && !isPaused && styles.driverMarkerActive,
                        isPaused && styles.driverMarkerPaused,
                      ]}
                    >
                      <Ionicons
                        name={isPaused ? "pause" : "car"}
                        size={22}
                        color="#fff"
                      />
                    </View>
                  </View>
                </Marker>
              )}

              {/* Pickup Marker */}
              {pickupCoords && (
                <Marker
                  key="pickup-marker"
                  coordinate={pickupCoords}
                  anchor={{ x: 0.5, y: 0.5 }}
                >
                  <View
                    style={[
                      styles.pickupMarker,
                      isNearPickup && styles.pickupMarkerNear,
                    ]}
                  >
                    <Ionicons name="location" size={18} color="#fff" />
                  </View>
                </Marker>
              )}

              {/* Destination Marker - Only if exists */}
              {destCoords && hasDestination && (
                <Marker
                  key="dest-marker"
                  coordinate={destCoords}
                  anchor={{ x: 0.5, y: 0.5 }}
                >
                  <View
                    style={[
                      styles.destMarker,
                      isNearDestination && styles.destMarkerNear,
                    ]}
                  >
                    <Ionicons name="flag" size={18} color="#fff" />
                  </View>
                </Marker>
              )}

              {/* Route: Driver to Pickup */}
              {showDriverToPickupRoute &&
                !hasArrivedAtPickup &&
                driverToPickupRoute.length > 0 &&
                !isPaused && (
                  <Polyline
                    key="driver-to-pickup"
                    coordinates={driverToPickupRoute}
                    strokeColor="#4285F4"
                    strokeWidth={6}
                    lineCap="round"
                    lineJoin="round"
                    geodesic={true}
                  />
                )}

              {/* Route: Pickup to Destination - Only if destination exists */}
              {showPickupToDestRoute &&
                pickupToDestRoute.length > 0 &&
                !isPaused &&
                hasDestination && (
                  <Polyline
                    key="pickup-to-dest"
                    coordinates={pickupToDestRoute}
                    strokeColor="#F29D38"
                    strokeWidth={6}
                    lineCap="round"
                    lineJoin="round"
                    geodesic={true}
                  />
                )}
            </MapView>

            {/* Route Loading */}
            {isRouteLoading && driverToPickupRoute.length === 0 && (
              <View style={styles.routeLoadingOverlay}>
                <ActivityIndicator size="small" color="#F29D38" />
                <Text style={styles.routeLoadingText}>Loading route...</Text>
              </View>
            )}

            {/* Map Controls */}
            <View style={styles.mapControls}>
              <TouchableOpacity
                style={styles.mapControlBtn}
                onPress={() => {
                  setShouldFollowDriver(false);
                  fitMapToLocations();
                }}
              >
                <Ionicons name="resize" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.mapControlBtn}
                onPress={zoomToDriver}
              >
                <Ionicons name="navigate" size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Follow Driver Toggle */}
            {isTracking && (
              <TouchableOpacity
                style={[
                  styles.followToggle,
                  shouldFollowDriver && styles.followToggleActive,
                ]}
                onPress={() => {
                  setShouldFollowDriver(!shouldFollowDriver);
                  if (!shouldFollowDriver && driverLocation) {
                    zoomToDriver();
                  }
                }}
              >
                <Ionicons
                  name={shouldFollowDriver ? "locate" : "locate-outline"}
                  size={18}
                  color={shouldFollowDriver ? "#4CAF50" : "#fff"}
                />
                <Text
                  style={[
                    styles.followToggleText,
                    shouldFollowDriver && styles.followToggleTextActive,
                  ]}
                >
                  {shouldFollowDriver ? "Following" : "Follow"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Bottom Container */}
          <View style={styles.bottomContainer}>
            {/* Passenger Info */}
            <View style={styles.passengerInfo}>
              <View style={styles.passengerAvatar}>
                <Ionicons name="person" size={24} color="#F29D38" />
              </View>
              <View style={styles.passengerDetails}>
                <Text style={styles.passengerName}>
                  {rideResponse[0]?.user?.name || "Passenger"}
                </Text>
                <Text style={styles.passengerPhone}>
                  📞 {rideResponse[0]?.user?.phone || "N/A"}
                </Text>
              </View>
              <TouchableOpacity style={styles.chatButton} onPress={handleChat}>
                <Ionicons name="chatbubble" size={18} color="#000" />
                <Text style={styles.chatButtonText}>Chat</Text>
              </TouchableOpacity>
            </View>

            {/* Status Badge */}
            <View style={styles.statusBadgeContainer}>
              <Text style={styles.statusBadgeText}>
                Status: {bookingStatus.toUpperCase() || "PENDING"}
                {isPaused && " ⏸️ PAUSED"}
              </Text>
            </View>

            {/* ACTION BUTTONS */}
            {rideStatus === "idle" && showRideStartedButton && (
              <TouchableOpacity
                style={styles.startRideBtn}
                onPress={handleRideStarted}
              >
                <Ionicons name="play" size={22} color="#fff" />
                <Text style={styles.startRideBtnText}>🚗 Start Ride</Text>
              </TouchableOpacity>
            )}

            {showArrivedButton && isNearPickup && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.arrivedBtn]}
                onPress={handleArrivedAtPickup}
              >
                <Ionicons name="location" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>📍 Arrived at Pickup</Text>
              </TouchableOpacity>
            )}

            {showOngoingButton && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.ongoingBtn]}
                onPress={handleOngoing}
              >
                <Ionicons name="person" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>🚶 Passenger Onboard</Text>
              </TouchableOpacity>
            )}

            {(rideStatus === "started" || rideStatus === "ongoing") &&
              showPauseButton &&
              !isPaused && (
                <TouchableOpacity
                  style={[styles.actionBtn, styles.pauseBtn]}
                  onPress={handlePauseRide}
                >
                  <Ionicons name="pause" size={22} color="#fff" />
                  <Text style={styles.actionBtnText}>⏸️ Pause Ride</Text>
                </TouchableOpacity>
              )}

            {isPaused && showResumeButton && (
              <TouchableOpacity
                style={[styles.actionBtn, styles.resumeBtn]}
                onPress={handleResumeRide}
              >
                <Ionicons name="play" size={22} color="#fff" />
                <Text style={styles.actionBtnText}>▶️ Resume Ride</Text>
              </TouchableOpacity>
            )}

            {isOngoing && rideStatus === "ongoing" && !isPaused && (
              <>
                {hasDestination ? (
                  // Point to Point - Show destination button
                  isNearDestination ? (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.destBtn]}
                      onPress={handleReachedDestination}
                    >
                      <Ionicons name="flag" size={22} color="#fff" />
                      <Text style={styles.actionBtnText}>
                        🏁 Reached Destination
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.destWaitingContainer}>
                      <Ionicons name="flag" size={22} color="#666" />
                      <Text style={styles.destWaitingText}>
                        🏁 {Math.round(distanceToDestination)}m to destination
                      </Text>
                    </View>
                  )
                ) : (
                  // Hourly/On-Demand - Ask passenger
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.askClientBtn]}
                    onPress={() => {
                      Alert.alert(
                        "📍 Where to go?",
                        "Please ask the passenger for the destination.",
                        [{ text: "OK", style: "default" }],
                      );
                    }}
                  >
                    <Ionicons name="chatbubble" size={22} color="#fff" />
                    <Text style={styles.actionBtnText}>💬 Ask Passenger</Text>
                  </TouchableOpacity>
                )}
              </>
            )}

            {rideStatus === "completed" && (
              <View style={styles.completedView}>
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                <Text style={styles.completedText}>🎉 Ride Completed!</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

// STYLES
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0A0A0A",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0A0A0A",
  },
  loadingText: {
    color: "#8E8E93",
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    marginTop: 16,
  },
  emptySubtitle: {
    color: "#8E8E93",
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
  },
  goBackButton: {
    marginTop: 20,
    backgroundColor: "#F29D38",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 12,
  },
  goBackButtonText: {
    color: "#000",
    fontSize: 16,
    fontWeight: "700",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  tripContainer: {
    backgroundColor: "#1A1A1A",
    borderRadius: 14,
    padding: 16,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  tripRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  tripLeft: {
    alignItems: "center",
    width: 20,
    marginRight: 12,
  },
  tripDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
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
    minHeight: 20,
    marginTop: 4,
  },
  tripLineActive: {
    backgroundColor: "#F29D38",
  },
  tripRight: {
    flex: 1,
    paddingBottom: 6,
  },
  tripLabel: {
    color: "#666",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tripLabelActive: {
    color: "#FFFFFF",
  },
  tripAddress: {
    color: "#666",
    fontSize: 13,
    fontWeight: "400",
    marginTop: 2,
    lineHeight: 18,
  },
  tripAddressActive: {
    color: "#FFFFFF",
  },
  distanceText: {
    color: "#F29D38",
    fontSize: 12,
    marginTop: 2,
  },
  arrivedText: {
    color: "#4CAF50",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  pausedText: {
    color: "#FF9800",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  mapContainer: {
    height: 350,
    marginHorizontal: 12,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#222",
    position: "relative",
    backgroundColor: "#1A1A1A",
  },
  map: {
    flex: 1,
  },
  routeLoadingOverlay: {
    position: "absolute",
    top: 12,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  routeLoadingText: {
    color: "#F29D38",
    fontSize: 12,
    backgroundColor: "rgba(0,0,0,0.8)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  mapControls: {
    position: "absolute",
    right: 12,
    top: 12,
    gap: 8,
  },
  mapControlBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#333",
  },
  followToggle: {
    position: "absolute",
    left: 12,
    bottom: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.85)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: "#333",
  },
  followToggleActive: {
    borderColor: "#4CAF50",
  },
  followToggleText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "500",
  },
  followToggleTextActive: {
    color: "#4CAF50",
  },
  driverMarkerWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  driverMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#4285F4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  driverMarkerActive: {
    backgroundColor: "#4CAF50",
  },
  driverMarkerPaused: {
    backgroundColor: "#FF9800",
  },
  pickupMarker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F29D38",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  pickupMarkerNear: {
    backgroundColor: "#4CAF50",
    borderColor: "#4CAF50",
  },
  destMarker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E74C3C",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  destMarkerNear: {
    backgroundColor: "#4CAF50",
    borderColor: "#4CAF50",
  },
  bottomContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
  },
  passengerInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#222",
  },
  passengerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#2A2A2A",
    justifyContent: "center",
    alignItems: "center",
  },
  passengerDetails: {
    flex: 1,
    marginLeft: 12,
  },
  passengerName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  passengerPhone: {
    color: "#8E8E93",
    fontSize: 12,
    marginTop: 2,
  },
  chatButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F29D38",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  chatButtonText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "600",
  },
  statusBadgeContainer: {
    backgroundColor: "#1A1A1A",
    borderRadius: 8,
    padding: 8,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  statusBadgeText: {
    color: "#F29D38",
    fontSize: 13,
    fontWeight: "600",
  },
  startRideBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#4CAF50",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  startRideBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  arrivedBtn: {
    backgroundColor: "#F29D38",
  },
  ongoingBtn: {
    backgroundColor: "#2196F3",
  },
  destBtn: {
    backgroundColor: "#4CAF50",
  },
  pauseBtn: {
    backgroundColor: "#FF9800",
  },
  resumeBtn: {
    backgroundColor: "#4CAF50",
  },
  askClientBtn: {
    backgroundColor: "#9C27B0",
  },
  completedView: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A2A1A",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "#2A4A2A",
  },
  completedText: {
    color: "#4CAF50",
    fontSize: 16,
    fontWeight: "700",
  },
  travelInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    gap: 6,
  },
  travelText: {
    color: "#8E8E93",
    fontSize: 12,
  },
  destWaitingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A1A1A",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    opacity: 0.6,
  },
  destWaitingText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
});

export default Booking;
