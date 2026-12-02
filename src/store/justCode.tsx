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
import { ref, set } from "firebase/database";
import { realTimeDb } from "../../firebase";

const { width, height } = Dimensions.get("window");
const BACKGROUND_LOCATION_TASK = "BACKGROUND_LIVE_TRACKING";
const GOOGLE_MAPS_API_KEY = "AIzaSyDZMPwuTtTXazrUOsqV2Q3W-zs8Ed2SUM8";

interface Coordinate {
  latitude: number;
  longitude: number;
}

type RideStatus = "idle" | "started" | "picked_up" | "completed";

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

const Booking = () => {
  const params = useLocalSearchParams();
  const bookingIdFromParams = params.bookingId as string;

  const mapRef = useRef<MapView | null>(null);
  const [rideResponse, setRideResponse] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isTracking, setIsTracking] = useState(false);
  const [rideStatus, setRideStatus] = useState<RideStatus>("idle");
  const [distanceToPickup, setDistanceToPickup] = useState<number>(0);
  const [hasArrivedAtPickup, setHasArrivedAtPickup] = useState(false);
  const [totalDistance, setTotalDistance] = useState<number>(0);
  const [heading, setHeading] = useState<number>(0);
  const [isMapReady, setIsMapReady] = useState(false);
  const [shouldFollowDriver, setShouldFollowDriver] = useState(false);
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

  const lastSyncedLocation = useRef<Coordinate | null>(null);
  const locationWatcher = useRef<Location.LocationSubscription | null>(null);
  const lastLocationRef = useRef<Coordinate | null>(null);
  const routeSyncTimeout = useRef<NodeJS.Timeout | null>(null);
  const totalDistanceRef = useRef<number>(0);
  const isFirstLoad = useRef(true);
  const hasFittedBounds = useRef(false);
  const watchId = useRef<any>(null);
  const firebaseInterval = useRef<NodeJS.Timeout | null>(null);
  const dbRef = useRef<any>(null);
  const driverIdRef = useRef<string>("");
  const pickupCoordsRef = useRef<Coordinate | null>(null);

  // Format distance in Miles
  const formatDistance = (meters: number) => {
    const miles = meters / 1609.344;
    if (miles >= 1) {
      return `${miles.toFixed(1)} mi`;
    } else {
      const yards = meters * 1.09361;
      if (yards >= 100) {
        return `${Math.round(yards)} yd`;
      } else {
        return `${Math.round(meters)} m`;
      }
    }
  };

  // ✅ UPDATE BOOKING STATUS API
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

      console.log("📤 Updating status:", payload);

      const response = await apiClient.post("booking-status-update", payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      console.log("✅ Booking status updated:", response.data);
      setBookingStatus(status);
      return true;
    } catch (error: any) {
      console.log(
        "❌ Error updating booking status:",
        error?.response?.data?.message || error.message,
      );
      ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
      return false;
    }
  };

  // ✅ SEND LOCATION TO FIREBASE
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
          }
        }
        if (!id) return;
      }

      const driverRef = ref(realTimeDb, `active_drivers/${id}`);
      await set(driverRef, {
        latitude: location.latitude,
        longitude: location.longitude,
        timestamp: Date.now(),
        status: "active",
        booking_id: rideResponse[0]?.id?.toString() || "",
        updated_at: new Date().toISOString(),
      });
      console.log("🔥 Location sent to Firebase:", location);
    } catch (error) {
      console.error("❌ Firebase send error:", error);
    }
  };

  // Zoom to driver
  const zoomToDriver = () => {
    if (mapRef.current && driverLocation) {
      setShouldFollowDriver(true);
      mapRef.current.animateCamera(
        {
          center: {
            latitude: driverLocation.latitude,
            longitude: driverLocation.longitude,
          },
          zoom: 17,
        },
        { duration: 800 },
      );
    }
  };

  // Fit map to show all locations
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

  // ✅ START REAL GPS TRACKING
  const startRealTracking = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        ToastAndroid.show("Location permission denied", ToastAndroid.SHORT);
        return;
      }

      // Start watching position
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

          console.log("📍 Location updated:", currentLocation);
          setDriverLocation(currentLocation);
          setHeading(location.coords.heading || 0);

          // ✅ Send to Firebase
          await sendLocationToFirebase(currentLocation);

          if (lastLocationRef.current) {
            const dist = getDistance(lastLocationRef.current, currentLocation);
            totalDistanceRef.current += dist;
            setTotalDistance(totalDistanceRef.current);
          }
          lastLocationRef.current = currentLocation;

          // ✅ FIX: read pickup coords from ref, not stale closure state
          const pickup = pickupCoordsRef.current;
          if (pickup && currentLocation) {
            const dist = getDistance(currentLocation, pickup);
            setDistanceToPickup(dist);
            console.log("📏 Distance to pickup:", dist, "meters");
          }
        },
      );

      console.log("✅ Location tracking started");
    } catch (error) {
      console.error("❌ Error starting tracking:", error);
    }
  };

  // Stop real tracking
  const stopRealTracking = async () => {
    if (watchId.current) {
      try {
        await watchId.current.remove();
        watchId.current = null;
        console.log("✅ Location tracking stopped");
      } catch (error) {
        console.error("❌ Error stopping tracking:", error);
      }
    }
    lastLocationRef.current = null;

    // ✅ Clear Firebase location
    const id = driverIdRef.current;
    if (id) {
      try {
        const driverRef = ref(realTimeDb, `active_drivers/${id}`);
        await set(driverRef, null);
        console.log("✅ Firebase location cleared");
      } catch (error) {
        console.error("❌ Error clearing Firebase:", error);
      }
    }
  };

  // Fetch route from Google Maps
  const fetchRoute = async (
    origin: Coordinate,
    destination: Coordinate,
  ): Promise<Coordinate[]> => {
    try {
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

  // Sync routes
  const syncRoutes = async () => {
    if (!driverLocation || !pickupCoords || !destCoords) return;

    setIsRouteLoading(true);
    try {
      if (routeSyncTimeout.current) {
        clearTimeout(routeSyncTimeout.current);
        routeSyncTimeout.current = null;
      }

      if (!hasArrivedAtPickup) {
        const route1 = await fetchRoute(driverLocation, pickupCoords);
        if (route1.length > 0) {
          setDriverToPickupRoute(route1);
        }
      }

      const route2 = await fetchRoute(pickupCoords, destCoords);
      if (route2.length > 0) {
        setPickupToDestRoute(route2);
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
      setIsRouteLoading(false);
    }
  };

  // ✅ HANDLE PICKUP REACHED
  const handlePickupReached = async () => {
    if (distanceToPickup > 500) {
      ToastAndroid.show(
        `You are ${formatDistance(distanceToPickup)} from pickup. Please reach within 500 meters.`,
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
      setRideStatus("picked_up");
      setDriverToPickupRoute([]);

      setTimeout(async () => {
        await updateBookingStatus("ongoing");
        ToastAndroid.show("✅ Ride is now ongoing!", ToastAndroid.SHORT);
      }, 1000);

      setTimeout(() => {
        fitMapToLocations();
      }, 300);

      ToastAndroid.show(
        "✅ Pickup reached! Heading to destination...",
        ToastAndroid.SHORT,
      );
    } catch (error) {
      console.error("Error in pickup reached:", error);
      ToastAndroid.show("Error updating status", ToastAndroid.SHORT);
    }
  };

  // ✅ HANDLE DESTINATION REACHED
  const handleDestinationReached = async () => {
    if (destCoords && driverLocation) {
      const distToDest = getDistance(driverLocation, destCoords);
      if (distToDest > 500) {
        ToastAndroid.show(
          `You are ${formatDistance(distToDest)} from destination. Please reach within 500 meters.`,
          ToastAndroid.LONG,
        );
        return;
      }
    }

    try {
      const success = await updateBookingStatus("completed");
      if (!success) {
        ToastAndroid.show("Failed to update status", ToastAndroid.SHORT);
        return;
      }

      setRideStatus("completed");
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

  // Handle End Ride
  const handleEndRide = async () => {
    try {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
      setIsTracking(false);
      setRideStatus("idle");
      setHasArrivedAtPickup(false);
      setShouldFollowDriver(false);

      await stopRealTracking();

      setDriverToPickupRoute([]);
      setPickupToDestRoute([]);
      setTotalDistance(0);
      totalDistanceRef.current = 0;

      ToastAndroid.show("Ride ended successfully!", ToastAndroid.SHORT);
      router.back();
    } catch (error) {
      console.error("Error ending ride:", error);
      Alert.alert("Error", "Failed to end ride");
    }
  };

  // ✅ HANDLE START RIDE
  const handleStartRide = async () => {
    try {
      const { status: fg } = await Location.requestForegroundPermissionsAsync();
      const { status: bg } = await Location.requestBackgroundPermissionsAsync();

      if (fg !== "granted" || bg !== "granted") {
        Alert.alert(
          "Permissions Required",
          "Location permissions are required.",
        );
        return;
      }

      // ✅ Update status to 'ongoing'
      const success = await updateBookingStatus("ongoing");
      if (!success) {
        ToastAndroid.show("Failed to update ride status", ToastAndroid.SHORT);
      }

      await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 4000,
        distanceInterval: 1,
        foregroundService: {
          notificationTitle: "Ride Active",
          notificationBody: "Live location sync active...",
          notificationColor: "#F29D38",
        },
      });

      setIsTracking(true);
      setRideStatus("started");
      setHasArrivedAtPickup(false);
      setTotalDistance(0);
      totalDistanceRef.current = 0;
      setShouldFollowDriver(true);

      await startRealTracking();

      setTimeout(() => zoomToDriver(), 500);
      ToastAndroid.show("🚗 Ride Started!", ToastAndroid.SHORT);
    } catch (error) {
      console.error("Start tracking error:", error);
      Alert.alert("Error", "Failed to start ride");
    }
  };

  // Navigate to Chat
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

        // Get driver ID
        const userInfoRaw = await AsyncStorage.getItem("user_info");
        if (userInfoRaw) {
          const parsedData = JSON.parse(userInfoRaw);
          const userObj = parsedData?.user || parsedData;
          if (userObj?.id) {
            const id = userObj.id.toString();
            driverIdRef.current = id;
            setDriverId(id);
          }
        }

        let initialCoords: Coordinate | null = null;
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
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

        const response = await apiClient.post(
          "bookings",
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        const bookingData = response.data?.data || [];
        console.log("📋 Total bookings:", bookingData.length);

        let activeTrip = null;
        if (bookingIdFromParams) {
          activeTrip = bookingData.find(
            (b: any) => b.id.toString() === bookingIdFromParams.toString(),
          );
          console.log("🔍 Looking for booking:", bookingIdFromParams);
          console.log("✅ Found:", activeTrip ? "YES" : "NO");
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
              console.log("📍 Pickup coordinates:", pickupGeo);
            } else if (initialCoords) {
              setPickupCoords({
                latitude: initialCoords.latitude + 0.005,
                longitude: initialCoords.longitude + 0.005,
              });
            }
          }

          if (activeTrip?.to_location) {
            const destGeo = await geocodeAddress(activeTrip.to_location);
            if (destGeo) {
              setDestCoords(destGeo);
              console.log("📍 Destination coordinates:", destGeo);
            } else if (initialCoords) {
              setDestCoords({
                latitude: initialCoords.latitude + 0.01,
                longitude: initialCoords.longitude + 0.01,
              });
            }
          }

          // ✅ FIX: resume both background task + foreground watcher on app restart
          if (activeTrip.status === "ongoing") {
            setRideStatus("started");
            setIsTracking(true);
            setHasArrivedAtPickup(false);

            try {
              const alreadyRunning =
                await Location.hasStartedLocationUpdatesAsync(
                  BACKGROUND_LOCATION_TASK,
                );
              if (!alreadyRunning) {
                const { status: bg } =
                  await Location.requestBackgroundPermissionsAsync();
                if (bg === "granted") {
                  await Location.startLocationUpdatesAsync(
                    BACKGROUND_LOCATION_TASK,
                    {
                      accuracy: Location.Accuracy.BestForNavigation,
                      timeInterval: 4000,
                      distanceInterval: 1,
                      foregroundService: {
                        notificationTitle: "Ride Active",
                        notificationBody: "Live location sync active...",
                        notificationColor: "#F29D38",
                      },
                    },
                  );
                }
              }
            } catch (resumeError) {
              console.log("Background resume error:", resumeError);
            }

            await startRealTracking();
          } else if (
            activeTrip.status === "arrived" ||
            activeTrip.status === "picked_up"
          ) {
            setRideStatus("picked_up");
            setHasArrivedAtPickup(true);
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

  // ✅ Keep pickupCoordsRef in sync so the GPS watcher callback always sees fresh value
  useEffect(() => {
    pickupCoordsRef.current = pickupCoords;
  }, [pickupCoords]);

  // ✅ FIX: throttled route sync — only resync after driver has moved ~30m,
  // instead of firing on every single GPS update (which was hammering the
  // Directions API every ~2s and causing it to silently rate-limit / stop
  // refreshing the polyline, which looks like "the driver isn't moving").
  useEffect(() => {
    if (!driverLocation || !pickupCoords || !destCoords || hasArrivedAtPickup) {
      return;
    }

    if (!lastSyncedLocation.current) {
      syncRoutes();
      return;
    }

    try {
      const movedMeters = getDistance(
        driverLocation,
        lastSyncedLocation.current,
      );
      if (movedMeters > 30) {
        syncRoutes();
      }
    } catch (e) {
      console.log("Distance check error:", e);
    }
  }, [driverLocation, pickupCoords, destCoords, hasArrivedAtPickup]);

  // Calculate distance
  useEffect(() => {
    if (driverLocation && pickupCoords) {
      const dist = getDistance(driverLocation, pickupCoords);
      setDistanceToPickup(dist);
    }
  }, [driverLocation, pickupCoords]);

  // FOLLOW DRIVER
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
            zoom: 17,
            heading: heading || 0,
          },
          { duration: 800 },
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

  // ✅ Cleanup on unmount
  useEffect(() => {
    return () => {
      stopRealTracking();
      if (routeSyncTimeout.current) {
        clearTimeout(routeSyncTimeout.current);
      }
      if (firebaseInterval.current) {
        clearInterval(firebaseInterval.current);
      }
      // Clear Firebase location
      const id = driverIdRef.current;
      if (id) {
        const driverRef = ref(realTimeDb, `active_drivers/${id}`);
        set(driverRef, null).catch(() => {});
      }
    };
  }, []);

  const isNearPickup = distanceToPickup <= 500;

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
            {/* Pickup */}
            <View style={styles.tripRow}>
              <View style={styles.tripLeft}>
                <View
                  style={[
                    styles.tripDot,
                    (rideStatus === "started" ||
                      rideStatus === "picked_up" ||
                      rideStatus === "completed") &&
                      styles.tripDotActive,
                  ]}
                />
                {(rideStatus === "started" || rideStatus === "picked_up") && (
                  <View
                    style={[
                      styles.tripLine,
                      (rideStatus === "picked_up" ||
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
                      rideStatus === "completed") &&
                      styles.tripAddressActive,
                  ]}
                  numberOfLines={2}
                >
                  {rideResponse[0]?.from_location || "Loading..."}
                </Text>
                {rideStatus === "started" && (
                  <Text style={styles.distanceText}>
                    {formatDistance(distanceToPickup)} away
                  </Text>
                )}
                {rideStatus === "picked_up" && (
                  <Text style={styles.arrivedText}>✅ Arrived</Text>
                )}
              </View>
            </View>

            {/* On Trip */}
            <View style={styles.tripRow}>
              <View style={styles.tripLeft}>
                <View
                  style={[
                    styles.tripDot,
                    (rideStatus === "picked_up" ||
                      rideStatus === "completed") &&
                      styles.tripDotActive,
                  ]}
                />
                {rideStatus === "picked_up" && (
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
                    (rideStatus === "picked_up" ||
                      rideStatus === "completed") &&
                      styles.tripLabelActive,
                  ]}
                >
                  On Trip
                </Text>
                <Text
                  style={[
                    styles.tripAddress,
                    (rideStatus === "picked_up" ||
                      rideStatus === "completed") &&
                      styles.tripAddressActive,
                  ]}
                >
                  {rideStatus === "picked_up" || rideStatus === "completed"
                    ? "Passenger on board 🚗"
                    : "Waiting for pickup"}
                </Text>
              </View>
            </View>

            {/* Drop Off */}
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
              </View>
            </View>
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
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
              }}
              showsUserLocation={false}
              showsMyLocationButton={false}
              showsCompass={true}
              showsScale={true}
              showsBuildings={true}
              showsTraffic={true}
              zoomEnabled={true}
              zoomControlEnabled={false}
              onMapReady={() => {
                setIsMapReady(true);
                setTimeout(() => {
                  if (!hasFittedBounds.current) {
                    fitMapToLocations();
                  }
                }, 500);
              }}
            >
              {/* Driver Marker - Simple Car Icon */}
              {driverLocation && driverLocation.latitude && (
                <Marker
                  key="driver-marker"
                  coordinate={driverLocation}
                  anchor={{ x: 0.5, y: 0.5 }}
                  rotation={heading || 0}
                >
                  <View style={styles.driverMarkerWrapper}>
                    <View
                      style={[
                        styles.driverMarker,
                        isTracking && styles.driverMarkerActive,
                      ]}
                    >
                      <Ionicons name="car" size={22} color="#fff" />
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
                  <View style={styles.pickupMarker}>
                    <Ionicons name="location" size={18} color="#fff" />
                  </View>
                </Marker>
              )}

              {/* Destination Marker */}
              {destCoords && (
                <Marker
                  key="dest-marker"
                  coordinate={destCoords}
                  anchor={{ x: 0.5, y: 0.5 }}
                >
                  <View style={styles.destMarker}>
                    <Ionicons name="flag" size={18} color="#fff" />
                  </View>
                </Marker>
              )}

              {/* Routes - Driver to Pickup (only if not arrived) */}
              {!hasArrivedAtPickup && driverToPickupRoute.length > 0 && (
                <Polyline
                  key="driver-to-pickup"
                  coordinates={driverToPickupRoute}
                  strokeColor="#4285F4"
                  strokeWidth={5}
                  lineCap="round"
                  lineJoin="round"
                />
              )}

              {/* Routes - Pickup to Destination */}
              {pickupToDestRoute.length > 0 && (
                <Polyline
                  key="pickup-to-dest"
                  coordinates={pickupToDestRoute}
                  strokeColor="#F29D38"
                  strokeWidth={5}
                  lineCap="round"
                  lineJoin="round"
                />
              )}
            </MapView>

            {/* Route Loading */}
            {isRouteLoading && (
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

          {/* Bottom Actions */}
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
              </Text>
            </View>

            {/* Action Buttons */}
            {!isTracking ? (
              <TouchableOpacity
                style={styles.startRideBtn}
                onPress={handleStartRide}
              >
                <Ionicons name="play" size={22} color="#fff" />
                <Text style={styles.startRideBtnText}>Start Ride</Text>
              </TouchableOpacity>
            ) : rideStatus === "started" ? (
              <>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    !isNearPickup && styles.actionBtnDisabled,
                  ]}
                  onPress={handlePickupReached}
                  disabled={!isNearPickup}
                >
                  <Ionicons
                    name="location"
                    size={22}
                    color={isNearPickup ? "#fff" : "#666"}
                  />
                  <Text
                    style={[
                      styles.actionBtnText,
                      !isNearPickup && styles.actionBtnTextDisabled,
                    ]}
                  >
                    {isNearPickup
                      ? "✅ Arrived at Pickup"
                      : `${formatDistance(distanceToPickup)} to pickup`}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.stopBtn}
                  onPress={handleEndRide}
                >
                  <Ionicons name="stop-circle" size={22} color="#fff" />
                  <Text style={styles.stopBtnText}>Stop Ride</Text>
                </TouchableOpacity>
              </>
            ) : rideStatus === "picked_up" ? (
              <>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.destBtn]}
                  onPress={handleDestinationReached}
                >
                  <Ionicons name="flag" size={22} color="#fff" />
                  <Text style={styles.actionBtnText}>
                    🏁 Reached Destination
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.stopBtn}
                  onPress={handleEndRide}
                >
                  <Ionicons name="stop-circle" size={22} color="#fff" />
                  <Text style={styles.stopBtnText}>Stop Ride</Text>
                </TouchableOpacity>
              </>
            ) : rideStatus === "completed" ? (
              <View style={styles.completedView}>
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                <Text style={styles.completedText}>🎉 Ride Completed!</Text>
              </View>
            ) : null}

            {/* Distance Traveled */}
            {isTracking && (
              <View style={styles.travelInfo}>
                <Ionicons name="speedometer" size={16} color="#8E8E93" />
                <Text style={styles.travelText}>
                  {formatDistance(totalDistance)} traveled
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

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

  // Trip Status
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

  // Map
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

  // Route Loading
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

  // Map Controls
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

  // Follow Toggle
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

  // Driver Marker - Simple Car
  driverMarkerWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  driverMarker: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#4285F4",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  driverMarkerActive: {
    backgroundColor: "#4CAF50",
  },

  // Pickup Marker
  pickupMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F29D38",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },

  // Destination Marker
  destMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#E74C3C",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },

  // Bottom Container
  bottomContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
  },

  // Passenger Info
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

  // Status Badge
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

  // Start Ride Button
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

  // Action Buttons
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F29D38",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  actionBtnDisabled: {
    backgroundColor: "#2C2C2E",
    opacity: 0.6,
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  actionBtnTextDisabled: {
    color: "#666",
  },
  destBtn: {
    backgroundColor: "#4CAF50",
  },

  // Stop Button
  stopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E74C3C",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  stopBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  // Completed View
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

  // Travel Info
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
});

export default Booking;
