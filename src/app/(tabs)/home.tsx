import CustomHeader from "@/component/customHeader";
import StatusCard from "@/component/statusCard";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont, scaleHeight } from "@/utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

interface LocationState {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

const Home = () => {
  const [location, setLocation] = useState<LocationState | null>(null);
  const [currentAddress, setCurrentAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { getUser } = useUserStore();

  const user = getUser();
  const [rideStats, setRideStats] = useState({
    totalTrips: "0",
    totalEarnings: "0",
    driverRating: "0",
    milesDriven: "0",
  });

  const getUserLocation = async () => {
    const DEFAULT_LATITUDE = 22.5726;
    const DEFAULT_LONGITUDE = 88.3639;

    try {
      setLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocation({
          latitude: DEFAULT_LATITUDE,
          longitude: DEFAULT_LONGITUDE,
          latitudeDelta: 0.015,
          longitudeDelta: 0.012,
        });
        setCurrentAddress("Default City Hub");
        setLoading(false);
        return;
      }

      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Highest,
      }).catch((err) => {
        console.log("GPS fetch timed out or failed, catching silently:", err);
        return null;
      });

      let latitude = DEFAULT_LATITUDE;
      let longitude = DEFAULT_LONGITUDE;

      if (currentPosition && currentPosition.coords) {
        latitude = currentPosition.coords.latitude;
        longitude = currentPosition.coords.longitude;
      }

      const initialCoords = {
        latitude,
        longitude,
        latitudeDelta: 0.015,
        longitudeDelta: 0.012,
      };

      setLocation(initialCoords);
      setLoading(false);

      if (currentPosition) {
        try {
          const address = await Location.reverseGeocodeAsync({
            latitude,
            longitude,
          });
          if (address && address.length > 0) {
            const place = address[0];
            const fullAddress = [
              place.name,
              place.street,
              place.city,
              place.region,
              place.postalCode,
            ]
              .filter(Boolean)
              .join(", ");

            setCurrentAddress(fullAddress);
          } else {
            setCurrentAddress("Location active");
          }
        } catch (geoError) {
          console.log("⚠️ Geocode timed out:", geoError);
          setCurrentAddress(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        }
      } else {
        setCurrentAddress("Default Service Area");
      }
    } catch (error) {
      console.log("Fatal Location Error handled gracefully:", error);
      setLocation({
        latitude: DEFAULT_LATITUDE,
        longitude: DEFAULT_LONGITUDE,
        latitudeDelta: 0.015,
        longitudeDelta: 0.012,
      });
      setCurrentAddress("Default Service Area");
      setLoading(false);
    }
  };

  const getDriverRideInfo = async () => {
    try {
      const response = await apiClient.post(
        "driver/data/get",
        {
          driver_id: user.userId,
        },
        {
          headers: {
            Authorization: `Bearer ${user.userToken}`,
          },
        },
      );
      if (response.data) {
        setRideStats({
          totalTrips: response.data.stats.total_tips || "0",
          totalEarnings: response.data.stats.driver_earnings || "0",
          driverRating: response.data.stats.total_distance.rating || "0",
          milesDriven: response.data.stats.total_distance
            ? parseFloat(response.data.stats.total_distance).toFixed(2)
            : "0",
        });
      }
    } catch (error: any) {
      console.log("API Error Details:", error?.response?.data || error.message);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([getUserLocation(), getDriverRideInfo()]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    getUserLocation();
  }, []);

  useFocusEffect(
    useCallback(() => {
      getDriverRideInfo();
    }, []),
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <CustomHeader title="Dashboard" backBtn={false} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F39E3A"
            colors={["#F39E3A"]}
          />
        }
      >
        <View style={styles.gridContainer}>
          <StatusCard
            icon={photos.car}
            label="Total Trips"
            value={rideStats.totalTrips}
          />
          <StatusCard
            icon={photos.car}
            label="Total Earnings"
            value={rideStats.totalEarnings}
          />
          <StatusCard
            icon={photos.car}
            label="Driver Rating"
            value={rideStats.driverRating}
          />
          <StatusCard
            icon={photos.car}
            label="Miles Driven"
            value={rideStats.milesDriven}
          />
        </View>

        <View style={styles.mapBoxContainer}>
          {loading ? (
            <View style={styles.centerFallback}>
              <ActivityIndicator size="large" color="#F39E3A" />
              <Text style={styles.infoText}>Updating Location...</Text>
            </View>
          ) : (
            location && (
              <View style={styles.mapWrapper}>
                <View style={styles.addressContainer}>
                  <View style={styles.addressHeaderRow}>
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <Ionicons
                        name="location-outline"
                        size={responsiveFont(16)}
                        color="#F39E3A"
                      />
                      <Text style={styles.addressTitle}> You are here</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.refreshButton}
                      onPress={getUserLocation}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="refresh"
                        size={responsiveFont(16)}
                        color="#F39E3A"
                      />
                      <Text style={styles.refreshText}>Sync</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.addressText} numberOfLines={2}>
                    {currentAddress || "Resolving location address..."}
                  </Text>
                </View>

                <MapView
                  style={styles.map}
                  initialRegion={location}
                  region={location}
                  showsUserLocation
                >
                  <Marker
                    coordinate={{
                      latitude: location.latitude,
                      longitude: location.longitude,
                    }}
                    title="Your Location"
                    description={currentAddress}
                  />
                </MapView>
              </View>
            )
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Home;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scrollContent: {
    paddingBottom: moderateScale(20),
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(6),
  },
  mapBoxContainer: {
    height: scaleHeight(350),
    marginHorizontal: moderateScale(12),
    marginTop: moderateScale(15),
    borderRadius: moderateScale(20),
    overflow: "hidden",
    backgroundColor: "#1C1C1E",
    borderWidth: 1,
    borderColor: "#2C2C2E",
  },
  mapWrapper: {
    flex: 1,
  },
  addressContainer: {
    padding: moderateScale(12),
    backgroundColor: "#1C1C1E",
    borderBottomWidth: 1,
    borderBottomColor: "#2C2C2E",
  },
  addressHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  addressTitle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(14),
    fontWeight: "700",
  },
  addressText: {
    color: "#B0B0B0",
    fontSize: responsiveFont(12),
    marginTop: moderateScale(4),
    lineHeight: responsiveFont(17),
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(243, 158, 58, 0.15)",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(5),
    borderRadius: moderateScale(12),
    gap: moderateScale(4),
    borderWidth: 1,
    borderColor: "rgba(243, 158, 58, 0.3)",
  },
  refreshText: {
    color: "#F39E3A",
    fontSize: responsiveFont(11),
    fontWeight: "600",
  },
  centerFallback: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    minHeight: scaleHeight(200),
  },
  infoText: {
    color: "#FFFFFF",
    marginTop: moderateScale(10),
    fontSize: responsiveFont(14),
  },
  map: {
    flex: 1,
    minHeight: scaleHeight(300),
  },
});
