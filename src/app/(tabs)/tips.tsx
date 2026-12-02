import CustomHeader from "@/component/customHeader";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BASE_URL =
  "https://cdp.xka.mybluehost.me/cabbooking-backend/storage/app/public/";

interface Booking {
  id: number;
  driver_id: number;
  user_id: number;
  vehicle_id: number | null;
  booking_type: string;
  from_location: string;
  to_location: string;
  duration: string | null;
  booking_date: string;
  pickup_time: string;
  booked_for: string;
  total_fee: string;
  base_fee: string;
  graduity: string;
  fullesurcharge: string;
  distance: string;
  booking_note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    name: string;
    phone: string;
    email: string;
    address: string;
    status: string;
  };
  vehicle_class: {
    id: number;
    vehicle_class: string;
    vehicle_class_image: string;
    allowed_passengers: number;
  };
}

const Tips = () => {
  const [bookingList, setBookingList] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { getUser } = useUserStore();

  const user = getUser();

  const getBooking = async () => {
    try {
      const response = await apiClient.post(
        "/bookings",
        {},
        {
          headers: {
            Authorization: `Bearer ${user.userToken}`,
          },
        },
      );

      if (response?.data?.data) {
        // Filter out completed rides
        const filteredBookings = response.data.data.filter(
          (booking: Booking) => booking.status !== "completed",
        );
        console.log("this is booking data", filteredBookings);
        setBookingList(filteredBookings);
      }
    } catch (error: any) {
      Alert.alert(
        "Error Occured",
        error?.response?.data?.message || "Something went wrong",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Load on mount
  useEffect(() => {
    getBooking();
  }, []);

  // Refresh on focus using expo-router's useFocusEffect
  useFocusEffect(
    useCallback(() => {
      getBooking();
      return () => {};
    }, []),
  );

  const onRefresh = () => {
    setRefreshing(true);
    getBooking();
  };

  const handleStartRide = (bookingId: number) => {
    try {
      console.log("Navigating to booking:", bookingId);
      router.push({
        pathname: "/booking",
        params: { bookingId: bookingId.toString() },
      });
    } catch (error) {
      console.log("Navigation error:", error);
      Alert.alert("Error", "Failed to navigate to booking details");
    }
  };

  // Navigate to Chat with Passenger Data
  const handleChat = async (passenger: any, booking: any) => {
    try {
      const userInfoRaw = await AsyncStorage.getItem("user_info");
      let driverName = "Driver";
      if (userInfoRaw) {
        const userInfo = JSON.parse(userInfoRaw);
        driverName = userInfo.name || "Driver";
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
          }),
          driver: JSON.stringify({
            id: booking.driver_id,
            name: driverName,
          }),
          driverId: String(booking.driver_id),
        },
      });
    } catch (error) {
      console.log("Error getting driver info:", error);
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
          }),
          driver: JSON.stringify({
            id: booking.driver_id,
            name: "Driver",
          }),
          driverId: String(booking.driver_id),
        },
      });
    }
  };

  // Convert 24hr to 12hr AM/PM format
  const convertToAMPM = (time: string) => {
    if (!time) return "N/A";
    try {
      const [hours, minutes] = time.split(":").map(Number);
      const ampm = hours >= 12 ? "PM" : "AM";
      const hour12 = hours % 12 || 12;
      return `${hour12}:${minutes.toString().padStart(2, "0")} ${ampm}`;
    } catch (e) {
      return time;
    }
  };

  // Format date to readable format
  const formatDate = (date: string) => {
    if (!date) return "N/A";
    try {
      const d = new Date(date);
      const options: Intl.DateTimeFormatOptions = {
        month: "short",
        day: "numeric",
        year: "numeric",
      };
      return d.toLocaleDateString("en-US", options);
    } catch (e) {
      return date;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "driver_assigned":
        return "#FF9800";
      case "arrived":
        return "#4CAF50";
      case "picked_up":
        return "#2196F3";
      case "ongoing":
        return "#4CAF50";
      case "completed":
        return "#2196F3";
      case "cancelled":
        return "#F44336";
      default:
        return "#9E9E9E";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "driver_assigned":
        return "car-outline";
      case "arrived":
        return "location-outline";
      case "picked_up":
        return "person-outline";
      case "ongoing":
        return "navigate-circle-outline";
      case "completed":
        return "checkmark-circle-outline";
      case "cancelled":
        return "close-circle-outline";
      default:
        return "time-outline";
    }
  };

  // ✅ Get button text based on status
  const getButtonText = (status: string) => {
    switch (status) {
      case "driver_assigned":
        return "Accept & Start";
      case "arrived":
        return " Continue to Destination";
      case "picked_up":
        return " Continue Ride";
      case "ongoing":
        return "Continue Ride";
      default:
        return "Start Ride";
    }
  };

  // ✅ Get button style based on status
  const getButtonStyle = (status: string) => {
    switch (status) {
      case "driver_assigned":
        return styles.startRideButton;
      case "arrived":
        return [styles.startRideButton, styles.continueButton];
      case "picked_up":
        return [styles.startRideButton, styles.continueButton];
      case "ongoing":
        return [styles.startRideButton, styles.continueButton];
      default:
        return styles.startRideButton;
    }
  };

  const renderBookingCard = ({ item }: { item: Booking }) => {
    const statusColor = getStatusColor(item.status);
    const statusIcon = getStatusIcon(item.status);
    const passengerName = item.user?.name || "Unknown";
    const passengerPhone = item.user?.phone || "N/A";

    const formattedDate = formatDate(item.booking_date);
    const formattedTime = convertToAMPM(item.pickup_time);
    const totalAmount = item.offer_price || 0;

    // ✅ FIX: "arrived" and "picked_up" status ke liye bhi button dikhao
    const canStartRide =
      item.status === "driver_assigned" ||
      item.status === "ongoing" ||
      item.status === "arrived" ||
      item.status === "picked_up";

    // ✅ Check if destination exists for arrived status
    const hasDestination = item.to_location && item.to_location.trim() !== "";

    return (
      <View style={styles.card}>
        {/* Header: Status & Booking ID */}
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Ionicons
              name={statusIcon}
              size={responsiveFont(14)}
              color="#fff"
            />
            <Text style={styles.statusText}>
              {item.status.replace("_", " ").toUpperCase()}
            </Text>
          </View>
          <Text style={styles.bookingId}>#ID: {item.id}</Text>
        </View>

        {/* Passenger Info */}
        <View style={styles.passengerSection}>
          <View style={styles.avatarContainer}>
            <Image
              source={photos.user}
              style={styles.avatar}
              resizeMode="contain"
            />
          </View>
          <View style={styles.passengerInfo}>
            <Text style={styles.passengerName}>{passengerName}</Text>
          </View>
        </View>

        {/* Trip Details */}
        <View style={styles.tripDetails}>
          <View style={styles.locationRow}>
            <View style={styles.locationIconContainer}>
              <Ionicons
                name="location"
                size={responsiveFont(16)}
                color="#4CAF50"
              />
            </View>
            <View style={styles.locationTextContainer}>
              <Text style={styles.locationLabel}>Pickup</Text>
              <Text style={styles.locationText} numberOfLines={1}>
                {item.from_location}
              </Text>
              {/* ✅ Show "Arrived" badge if status is arrived */}
              {item.status === "arrived" && (
                <View style={styles.arrivedBadge}>
                  <Ionicons
                    name="checkmark-circle"
                    size={responsiveFont(12)}
                    color="#4CAF50"
                  />
                  <Text style={styles.arrivedBadgeText}>✓ Arrived</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.locationDivider} />

          <View style={styles.locationRow}>
            <View style={styles.locationIconContainer}>
              <Ionicons name="flag" size={responsiveFont(16)} color="#F44336" />
            </View>
            <View style={styles.locationTextContainer}>
              <Text style={styles.locationLabel}>Destination</Text>
              <Text style={styles.locationText} numberOfLines={1}>
                {item.to_location || "N/A"}
              </Text>
            </View>
          </View>
        </View>

        {/* Footer: Date, Time, Price, Distance */}
        <View style={styles.cardFooter}>
          <View style={styles.footerItem}>
            <Ionicons
              name="calendar-outline"
              size={responsiveFont(16)}
              color="#8E8E93"
            />
            <Text style={styles.footerText}>{formattedDate}</Text>
          </View>
          <View style={styles.footerItem}>
            <Ionicons
              name="time-outline"
              size={responsiveFont(16)}
              color="#8E8E93"
            />
            <Text style={styles.footerText}>{formattedTime}</Text>
          </View>
          <View style={styles.footerItem}>
            <Ionicons
              name="cash-outline"
              size={responsiveFont(16)}
              color="#4CAF50"
            />
            <Text style={[styles.footerText, styles.priceText]}>
              ${totalAmount.toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Vehicle Info with Distance in Miles */}
        {item.vehicle_class && (
          <View style={styles.vehicleSection}>
            <Ionicons
              name="car-sport"
              size={responsiveFont(16)}
              color="#8E8E93"
            />
            <Text style={styles.vehicleText}>
              {item.vehicle_class.vehicle_class} • {item.distance || "0"} miles
            </Text>
          </View>
        )}

        {item.booking_type && (
          <View style={styles.vehicleSection}>
            <Text style={styles.bookingTypeText}>Booking Type :</Text>
            <Text style={styles.vehicleText}>{item.booking_type}</Text>
          </View>
        )}

        {/* ✅ Action Buttons Row */}
        <View style={styles.actionRow}>
          {canStartRide ? (
            <>
              <TouchableOpacity
                style={getButtonStyle(item.status)}
                onPress={() => handleStartRide(item.id)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={
                    item.status === "arrived" || item.status === "picked_up"
                      ? "car"
                      : "navigate-circle"
                  }
                  size={responsiveFont(20)}
                  color="#000"
                />
                <Text style={styles.startRideText}>
                  {getButtonText(item.status)}
                </Text>
              </TouchableOpacity>

              {/* Chat button with passenger data */}
              <TouchableOpacity
                style={styles.chatButton}
                onPress={() => handleChat(item.user, item)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="chatbubble-ellipses"
                  size={responsiveFont(22)}
                  color="#F29D38"
                />
              </TouchableOpacity>
            </>
          ) : item.status === "completed" ? null : item.status === // Completed rides - don't show anything (already filtered out)
            "cancelled" ? (
            <>
              <View style={styles.cancelledContainer}>
                <Ionicons
                  name="close-circle"
                  size={responsiveFont(20)}
                  color="#F44336"
                />
                <Text style={styles.cancelledText}>Ride Cancelled</Text>
              </View>
              <TouchableOpacity
                style={styles.chatButton}
                onPress={() => handleChat(item.user, item)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="chatbubble-ellipses"
                  size={responsiveFont(22)}
                  color="#F29D38"
                />
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centeredContainer}>
        <ActivityIndicator size="large" color="#F29D38" />
        <Text style={styles.loadingText}>Loading trips...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CustomHeader title="Trip" backBtn={false} />

      {bookingList.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="car-outline" size={responsiveFont(80)} color="#333" />
          <Text style={styles.emptyTitle}>No Active Trips Available</Text>
          <Text style={styles.emptySubtitle}>
            You don't have any assigned trips yet.
          </Text>
        </View>
      ) : (
        <FlatList
          data={bookingList}
          renderItem={renderBookingCard}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={onRefresh}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#0A0A0A",
  },
  centeredContainer: {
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
  listContainer: {
    padding: moderateScale(16),
    paddingBottom: moderateScale(100),
  },
  card: {
    backgroundColor: "#1C1C1E",
    borderRadius: moderateScale(16),
    padding: moderateScale(16),
    marginBottom: moderateScale(16),
    borderWidth: 1,
    borderColor: "#2C2C2E",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
    gap: moderateScale(4),
  },
  statusText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(10),
    fontWeight: "700",
    marginLeft: moderateScale(4),
  },
  bookingId: {
    color: "#8E8E93",
    fontSize: responsiveFont(12),
  },
  passengerSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(14),
  },
  avatarContainer: {
    marginRight: moderateScale(12),
  },
  avatar: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(24),
  },
  passengerInfo: {
    flex: 1,
  },
  passengerName: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "600",
  },
  passengerPhone: {
    color: "#8E8E93",
    fontSize: responsiveFont(12),
    marginTop: moderateScale(2),
  },
  tripDetails: {
    backgroundColor: "#0A0A0A",
    borderRadius: moderateScale(12),
    padding: moderateScale(12),
    marginBottom: moderateScale(12),
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  locationIconContainer: {
    width: moderateScale(24),
    height: moderateScale(24),
    justifyContent: "center",
    alignItems: "center",
  },
  locationTextContainer: {
    flex: 1,
    marginLeft: moderateScale(4),
  },
  locationLabel: {
    color: "#8E8E93",
    fontSize: responsiveFont(10),
    fontWeight: "600",
    textTransform: "uppercase",
  },
  locationText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(13),
    fontWeight: "500",
    marginTop: moderateScale(1),
  },
  locationDivider: {
    height: moderateScale(16),
    width: 1,
    backgroundColor: "#2C2C2E",
    marginLeft: moderateScale(11),
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: moderateScale(12),
    borderTopWidth: 1,
    borderTopColor: "#2C2C2E",
  },
  footerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
  },
  footerText: {
    color: "#8E8E93",
    fontSize: responsiveFont(12),
  },
  priceText: {
    color: "#4CAF50",
    fontWeight: "700",
  },
  vehicleSection: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(12),
    paddingTop: moderateScale(12),
    borderTopWidth: 1,
    borderTopColor: "#2C2C2E",
    gap: moderateScale(8),
  },
  vehicleText: {
    color: "#8E8E93",
    fontSize: responsiveFont(12),
  },
  bookingTypeText: {
    color: "#8E8E93",
    fontSize: responsiveFont(13),
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(14),
    paddingTop: moderateScale(14),
    borderTopWidth: 1,
    borderTopColor: "#2C2C2E",
    gap: moderateScale(10),
  },
  startRideButton: {
    backgroundColor: "#F29D38",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: moderateScale(12),
    borderRadius: moderateScale(12),
    gap: moderateScale(8),
    flex: 1,
  },
  continueButton: {
    backgroundColor: "#4CAF50",
  },
  startRideText: {
    color: "#000",
    fontSize: responsiveFont(14),
    fontWeight: "700",
  },
  chatButton: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(12),
    backgroundColor: "#1C1C1E",
    borderWidth: 1,
    borderColor: "#F29D38",
    justifyContent: "center",
    alignItems: "center",
  },
  completedContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
    paddingVertical: moderateScale(8),
    flex: 1,
  },
  completedText: {
    color: "#4CAF50",
    fontSize: responsiveFont(14),
    fontWeight: "600",
  },
  cancelledContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
    paddingVertical: moderateScale(8),
    flex: 1,
  },
  cancelledText: {
    color: "#F44336",
    fontSize: responsiveFont(14),
    fontWeight: "600",
  },
  // ✅ New Styles
  arrivedBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(2),
    gap: moderateScale(4),
  },
  arrivedBadgeText: {
    color: "#4CAF50",
    fontSize: responsiveFont(11),
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: moderateScale(40),
  },
  emptyTitle: {
    color: "#FFFFFF",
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
});

export default Tips;
