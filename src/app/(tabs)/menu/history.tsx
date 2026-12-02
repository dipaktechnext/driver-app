import CustomHeader from "@/component/customHeader";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import {
  Calendar,
  Car,
  Clock,
  MapPin,
  Navigation,
  ShieldAlert,
  User,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Brand Color Palette
const BG_MAIN = "#000000";
const SURFACE_CARD = "#1C1C1E";
const TEXT_AMBER = "#F29D38";
const TEXT_MUTED = "#8E8E93";
const GREEN_MUTED = "#30D158";
const RED_MUTED = "#FF453A";

interface RideHistoryItem {
  id: number;
  vehicle_class: number;
  driver_id: number;
  user_id: number;
  vehicle_id: number;
  booking_type: string;
  from_location: string;
  to_location: string;
  duration: string;
  booking_date: string;
  pickup_time: string;
  booked_for: string;
  total_fee: string;
  base_fee: string;
  graduity: string;
  fullesurcharge: string;
  distance: string;
  booking_note: string;
  status: string;
  offer_price: number;
  created_at: string;
  updated_at: string;
  user: {
    id: number;
    name: string;
    email: string;
    phone: string;
    status: string;
  };
}

export default function RideHistoryScreen() {
  const [rideDetail, setRideDetail] = useState<RideHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { getUser } = useUserStore();
  const user = getUser();

  const fetchRideHistory = async () => {
    try {
      const driverRideResponse = await apiClient.post(
        "driver/rides/all",
        {
          driver_id: user.userId,
        },
        {
          headers: {
            Authorization: `Bearer ${user.userToken}`,
          },
        },
      );

      // Check if the response indicates no bookings
      if (
        !driverRideResponse.data.status ||
        driverRideResponse.data.message === "No bookings found" ||
        !driverRideResponse.data.data ||
        driverRideResponse.data.data.length === 0
      ) {
        setRideDetail([]);
        setError(null);
      } else {
        setRideDetail(driverRideResponse.data.data);
        setError(null);
      }
    } catch (error: any) {
      console.error("Error fetching ride history:", error);
      setError(
        error?.response?.data?.message || "Failed to fetch ride history",
      );
      setRideDetail([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRideHistory();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchRideHistory();
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (timeString: string) => {
    const [hours, minutes] = timeString.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed":
        return GREEN_MUTED;
      case "cancelled":
        return RED_MUTED;
      case "pending":
        return TEXT_AMBER;
      default:
        return TEXT_MUTED;
    }
  };

  const EmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Navigation size={responsiveFont(48)} color={TEXT_AMBER} />
      </View>
      <Text style={styles.emptyTitle}>No Rides Yet</Text>
      <Text style={styles.emptySubtitle}>
        You haven't completed any rides yet. Your ride history will appear here
        once you complete your first ride.
      </Text>
    </View>
  );

  const ErrorState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <ShieldAlert size={responsiveFont(48)} color={RED_MUTED} />
      </View>
      <Text style={styles.emptyTitle}>Something Went Wrong</Text>
      <Text style={styles.emptySubtitle}>
        {error || "Unable to fetch your ride history. Please try again."}
      </Text>
    </View>
  );

  const renderRideCard = (ride: RideHistoryItem) => (
    <View key={ride.id} style={styles.card}>
      {/* Status Header Badge Row */}
      <View style={styles.cardHeaderRow}>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(ride.status) + "20" },
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              { color: getStatusColor(ride.status) },
            ]}
          >
            {ride.status.charAt(0).toUpperCase() + ride.status.slice(1)}
          </Text>
        </View>
        <Text style={styles.bookingId}>#{ride.id}</Text>
      </View>

      {/* Date & Time Metadata Segment */}
      <View style={styles.dateTimeRow}>
        <View style={styles.dateTimeItem}>
          <Calendar size={responsiveFont(14)} color={TEXT_MUTED} />
          <Text style={styles.dateTimeValue}>
            {formatDate(ride.booking_date)}
          </Text>
        </View>
        <View style={styles.dateTimeItem}>
          <Clock size={responsiveFont(14)} color={TEXT_MUTED} />
          <Text style={styles.dateTimeValue}>
            {formatTime(ride.pickup_time)}
          </Text>
        </View>
      </View>

      {/* Driver Details Profile Row */}
      <View style={styles.driverProfileRow}>
        <View style={styles.avatarCircle}>
          <User size={responsiveFont(22)} color={TEXT_AMBER} />
        </View>
        <View style={styles.driverMetaContainer}>
          <Text style={styles.driverNameText}>{ride.user.name}</Text>
          <View style={styles.bookingTypeContainer}>
            <Car size={responsiveFont(12)} color={TEXT_MUTED} />
            <Text style={styles.carTypeText}>{ride.booking_type}</Text>
          </View>
        </View>
        <View style={styles.priceContainer}>
          <Text style={styles.priceText}>
            ₹{ride.offer_price ? ride.offer_price.toFixed(0) : "0"}
          </Text>
        </View>
      </View>

      {/* Address Section */}
      <View style={styles.addressSection}>
        <View style={styles.timelineVisualizer}>
          <View style={styles.pickupNodeOuter}>
            <View style={styles.pickupNodeInner} />
          </View>
          <View style={styles.dottedConnectorLine} />
          <View style={styles.dropoffNodeOuter}>
            <View style={styles.dropoffNodeInner} />
          </View>
        </View>

        <View style={styles.addressInfoBlock}>
          <View style={styles.addressLineItem}>
            <MapPin size={responsiveFont(14)} color={TEXT_AMBER} />
            <Text numberOfLines={1} style={styles.addressText}>
              {ride.from_location}
            </Text>
          </View>

          <View
            style={[styles.addressLineItem, { marginTop: moderateScale(12) }]}
          >
            <MapPin size={responsiveFont(14)} color={GREEN_MUTED} />
            <Text numberOfLines={1} style={styles.addressText}>
              {ride.to_location}
            </Text>
          </View>
        </View>
      </View>

      {/* Booking Note (if exists) */}
      {ride.booking_note && (
        <View style={styles.noteContainer}>
          <Text style={styles.noteLabel}>Note:</Text>
          <Text style={styles.noteText}>{ride.booking_note}</Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={BG_MAIN} />
      <CustomHeader title="Ride History" backBtn={true} />

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={TEXT_AMBER} />
          <Text style={styles.loadingText}>Loading your rides...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollBody}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={TEXT_AMBER}
              colors={[TEXT_AMBER]}
            />
          }
        >
          {error ? (
            <ErrorState />
          ) : rideDetail.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <View style={styles.headerStats}>
                <Text style={styles.statsText}>
                  Total Rides: {rideDetail.length}
                </Text>
              </View>
              {rideDetail.map((ride) => renderRideCard(ride))}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG_MAIN,
  },
  scrollBody: {
    paddingHorizontal: moderateScale(16),
    paddingBottom: moderateScale(100),
    flexGrow: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: moderateScale(20),
  },
  loadingText: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(14),
    marginTop: moderateScale(12),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: moderateScale(30),
    paddingVertical: moderateScale(60),
  },
  emptyIconContainer: {
    width: moderateScale(100),
    height: moderateScale(100),
    borderRadius: moderateScale(50),
    backgroundColor: "rgba(242, 157, 56, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: moderateScale(24),
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(20),
    fontWeight: "700",
    marginBottom: moderateScale(8),
  },
  emptySubtitle: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(14),
    textAlign: "center",
    lineHeight: responsiveFont(20),
    paddingHorizontal: moderateScale(10),
  },
  headerStats: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(16),
  },
  statsText: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(14),
    fontWeight: "500",
  },
  card: {
    backgroundColor: SURFACE_CARD,
    borderRadius: moderateScale(20),
    padding: moderateScale(16),
    marginBottom: moderateScale(16),
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(14),
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
    borderWidth: 0.5,
    borderColor: "rgba(255,255,255,0.1)",
  },
  statusBadgeText: {
    fontSize: responsiveFont(12),
    fontWeight: "600",
  },
  bookingId: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(12),
    fontWeight: "500",
  },
  dateTimeRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: moderateScale(16),
    marginBottom: moderateScale(16),
  },
  dateTimeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
  },
  dateTimeValue: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(12),
    fontWeight: "500",
  },
  driverProfileRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(16),
  },
  avatarCircle: {
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(242, 157, 56, 0.2)",
  },
  driverMetaContainer: {
    flex: 1,
    marginLeft: moderateScale(12),
  },
  driverNameText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(15),
    fontWeight: "700",
  },
  bookingTypeContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(2),
    gap: moderateScale(4),
  },
  carTypeText: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(12),
  },
  priceContainer: {
    backgroundColor: "rgba(242, 157, 56, 0.15)",
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(12),
  },
  priceText: {
    color: TEXT_AMBER,
    fontSize: responsiveFont(14),
    fontWeight: "700",
  },
  addressSection: {
    flexDirection: "row",
    marginVertical: moderateScale(4),
  },
  timelineVisualizer: {
    alignItems: "center",
    width: moderateScale(20),
    justifyContent: "space-between",
    paddingVertical: moderateScale(4),
  },
  pickupNodeOuter: {
    width: moderateScale(14),
    height: moderateScale(14),
    borderRadius: moderateScale(7),
    borderWidth: 1.5,
    borderColor: TEXT_AMBER,
    justifyContent: "center",
    alignItems: "center",
  },
  pickupNodeInner: {
    width: moderateScale(6),
    height: moderateScale(6),
    borderRadius: moderateScale(3),
    backgroundColor: TEXT_AMBER,
  },
  dropoffNodeOuter: {
    width: moderateScale(14),
    height: moderateScale(14),
    borderRadius: moderateScale(7),
    borderWidth: 1.5,
    borderColor: GREEN_MUTED,
    justifyContent: "center",
    alignItems: "center",
  },
  dropoffNodeInner: {
    width: moderateScale(6),
    height: moderateScale(6),
    borderRadius: moderateScale(3),
    backgroundColor: GREEN_MUTED,
  },
  dottedConnectorLine: {
    width: 1,
    flex: 1,
    borderStyle: "dashed",
    borderWidth: 1,
    borderColor: TEXT_MUTED,
    marginVertical: moderateScale(2),
  },
  addressInfoBlock: {
    flex: 1,
    marginLeft: moderateScale(12),
    justifyContent: "center",
  },
  addressLineItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  addressText: {
    color: "#E5E5EA",
    fontSize: responsiveFont(13),
    fontWeight: "500",
    flex: 1,
  },
  noteContainer: {
    marginTop: moderateScale(12),
    paddingTop: moderateScale(12),
    borderTopWidth: 1,
    borderTopColor: "#2C2C2E",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(6),
  },
  noteLabel: {
    color: TEXT_AMBER,
    fontSize: responsiveFont(12),
    fontWeight: "600",
  },
  noteText: {
    color: TEXT_MUTED,
    fontSize: responsiveFont(12),
    flex: 1,
    lineHeight: responsiveFont(18),
  },
});
