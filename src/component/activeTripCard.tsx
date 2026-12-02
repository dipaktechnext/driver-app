import { colors } from "@/constant/color";
import { Dimensions, PixelRatio, StyleSheet, Text, View } from "react-native";
import CustomButton from "./customButton"; // Adjust path if needed

interface ActiveTripCardProps {
  passenger: string;
  pickup: string;
  drop: string;
  tripTime: string;
  distanceRemaining: string;
  onStartTrip?: () => void;
  onOpenMap?: () => void;
  onEndTrip?: () => void;
}

// ---------- Responsive scaling helpers ----------
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// Base dimensions from a standard 375x812 (iPhone X) design reference
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const scaleWidth = (size: number) => (SCREEN_WIDTH / BASE_WIDTH) * size;
const scaleHeight = (size: number) => (SCREEN_HEIGHT / BASE_HEIGHT) * size;

// Moderate scale: blends scaling with a factor so text/spacing doesn't grow too aggressively on large screens
const moderateScale = (size: number, factor = 0.5) =>
  size + (scaleWidth(size) - size) * factor;

const responsiveFont = (size: number) =>
  Math.round(PixelRatio.roundToNearestPixel(moderateScale(size)));
// ---------------------------------------------------

const ActiveTripCard = ({
  passenger,
  pickup,
  drop,
  tripTime,
  distanceRemaining,
  onStartTrip,
  onOpenMap,
  onEndTrip,
}: ActiveTripCardProps) => {
  const renderRow = (label: string, value: string) => (
    <View style={styles.infoRow} key={label}>
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
        {label} :
      </Text>
      <Text
        style={styles.value}
        numberOfLines={1}
        adjustsFontSizeToFit
        ellipsizeMode="tail"
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.cardContainer}>
      {/* Header Section */}
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Active Trip</Text>
      </View>

      {/* Trip Data Breakdown */}
      <View style={styles.detailsContainer}>
        {renderRow("Passenger", passenger)}
        {renderRow("Pickup", pickup)}
        {renderRow("Drop", drop)}
        {renderRow("Trip Time", tripTime)}
        {renderRow("Distance Remaining", distanceRemaining)}
      </View>

      {/* Vertically Stacked Action Buttons */}
      <View style={styles.actionButtonStack}>
        <CustomButton
          title="Start Trip"
          btnType="colored"
          btnColor="#F29D38"
          onPress={onStartTrip}
        />

        <CustomButton title="Open Map" btnType="bordered" onPress={onOpenMap} />

        <CustomButton
          title="End Trip"
          btnType="colored"
          btnColor="#E83D23"
          onPress={onEndTrip}
        />
      </View>
    </View>
  );
};

export default ActiveTripCard;

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: colors.uploadbtnbg,
    borderRadius: moderateScale(32),
    padding: moderateScale(10),
    width: "100%",
    borderWidth: 1,
    borderColor: colors.textInputbg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  headerTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  detailsContainer: {
    marginBottom: moderateScale(12),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: moderateScale(6),
    flexWrap: "wrap",
  },
  label: {
    fontSize: responsiveFont(16),
    color: "#FFFFFF",
    opacity: 0.9,
    flex: 1,
  },
  value: {
    fontSize: responsiveFont(16),
    color: "#FFFFFF",
    fontWeight: "500",
    textAlign: "right",
    flex: 1,
  },
  actionButtonStack: {
    flexDirection: "column",
    gap: moderateScale(10),
  },
});
