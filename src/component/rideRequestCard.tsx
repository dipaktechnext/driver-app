import { colors } from "@/constant/color";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { StyleSheet, Text, View } from "react-native";
interface RideRequestCardProps {
  passenger: string;
  pickup: string;
  drop: string;
  tripTime: string;
  distanceRemaining: string;
  fare: string;
  timeAgo: string;
}
const RideRequestCard = ({
  passenger,
  pickup,
  drop,
  tripTime,
  distanceRemaining,
  fare,
  timeAgo,
}: RideRequestCardProps) => {
  const renderRow = (label: string, value: string) => (
    <View style={styles.infoRow} key={label}>
      <Text style={styles.label}>{label} :</Text>
      <Text style={styles.value} numberOfLines={2} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.cardContainer}>
      {/* Header section - Showing Assigned Status */}
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Assigned Ride</Text>
        <Text style={styles.timeAgoText}>{timeAgo}</Text>
      </View>

      {/* Details breakdown */}
      <View style={styles.detailsContainer}>
        {renderRow("Passenger", passenger)}
        {renderRow("Pickup", pickup)}
        {renderRow("Drop", drop)}
        {renderRow("Trip Time", tripTime)}
        {renderRow("Distance", distanceRemaining)}
        {renderRow("Fare", fare)}
      </View>
    </View>
  );
};

export default RideRequestCard;

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: colors.uploadbtnbg || "#1E1E1E",
    borderRadius: moderateScale(24),
    padding: moderateScale(16),
    width: "100%",
    borderWidth: 1,
    borderColor: colors.textInputbg || "#2C2C2C",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: moderateScale(16),
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
    paddingBottom: moderateScale(8),
  },
  headerTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  timeAgoText: {
    fontSize: responsiveFont(13),
    color: "#00FF00",
    fontWeight: "600",
    backgroundColor: "rgba(0, 255, 0, 0.1)",
    paddingHorizontal: moderateScale(8),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(8),
  },
  detailsContainer: {
    marginBottom: moderateScale(4),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginVertical: moderateScale(6),
  },
  label: {
    fontSize: responsiveFont(15),
    color: "#A0A0A0",
    fontWeight: "500",
    flex: 0.4,
  },
  value: {
    fontSize: responsiveFont(15),
    color: "#FFFFFF",
    fontWeight: "600",
    textAlign: "right",
    flex: 0.6,
  },
});
