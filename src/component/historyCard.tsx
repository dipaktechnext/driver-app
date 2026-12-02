import { colors } from "@/constant/color";
import { useState } from "react";
import {
  Dimensions,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// ---------- Responsive scaling helpers ----------
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Base dimensions from a standard 375x812 (iPhone X) design reference
const BASE_WIDTH = 375;

const scaleWidth = (size: number) => (SCREEN_WIDTH / BASE_WIDTH) * size;

const moderateScale = (size: number, factor = 0.5) =>
  size + (scaleWidth(size) - size) * factor;

const responsiveFont = (size: number) =>
  Math.round(PixelRatio.roundToNearestPixel(moderateScale(size)));
// ---------------------------------------------------

interface HistoryCardProps {
  dateHeader: string; // e.g., "Today"
  passenger: string; // e.g., "John D"
  totalFare: string; // e.g., "$35"
  pickup: string; // e.g., "JFK Airport"
  drop: string; // e.g., "Manhattan Hotel"
  baseFare: string; // e.g., "$15"
  distanceFare: string; // e.g., "$12"
  tollFare: string; // e.g., "$5"
  calculatedTotal: string; // e.g., "$32"
}

const HistoryCard = ({
  dateHeader,
  passenger,
  totalFare,
  pickup,
  drop,
  baseFare,
  distanceFare,
  tollFare,
  calculatedTotal,
}: HistoryCardProps) => {
  const [toggle, setToggle] = useState(false);

  // Helper to render standard layout rows cleanly
  const renderRow = (label: string, value: string, isBold?: boolean) => (
    <View style={styles.infoRow} key={label}>
      <Text
        style={[styles.label, isBold && styles.boldText]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label} :
      </Text>
      <Text
        style={[styles.value, isBold && styles.boldText]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.cardContainer}>
      {/* Clickable Header Row */}
      <TouchableOpacity
        style={styles.headerRow}
        activeOpacity={0.7}
        onPress={() => setToggle((prev) => !prev)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.headerTitle}>{dateHeader}</Text>

        {/* Animated Arrow styling block based on toggle state */}
        <View
          style={[
            styles.chevronArrow,
            toggle ? styles.chevronUp : styles.chevronDown,
          ]}
        />
      </TouchableOpacity>

      {/* Conditional Detailed Block Panel */}
      {toggle && (
        <>
          {/* Primary Trip Overview Details */}
          <View style={styles.sectionContainer}>
            {renderRow(passenger, totalFare)}
            {renderRow("Pickup", pickup)}
            {renderRow("Drop", drop)}
          </View>
          {/* Horizontal Divider Line */}
          <View style={styles.divider} />
          {/* Lower Detailed Fare Breakdown Section */}
          <View style={styles.sectionContainer}>
            {renderRow("Base Fare", baseFare)}
            {renderRow("Distance Fare", distanceFare)}
            {renderRow("Toll", tollFare)}
            {renderRow("Total", calculatedTotal, true)}
          </View>
        </>
      )}
    </View>
  );
};

export default HistoryCard;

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
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: moderateScale(4),
  },
  headerTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  chevronArrow: {
    width: moderateScale(10),
    height: moderateScale(10),
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderColor: "#F29D38",
    marginRight: moderateScale(6),
  },
  /* Pointing downwards by default when closed */
  chevronDown: {
    transform: [{ rotate: "45deg" }],
    marginBottom: moderateScale(4),
  },
  /* Flips cleanly upside down pointing upwards when opened */
  chevronUp: {
    transform: [{ rotate: "-135deg" }],
    marginTop: moderateScale(4),
  },
  sectionContainer: {
    width: "100%",
    marginTop: moderateScale(8),
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: moderateScale(6),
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
    flex: 1.5,
  },
  boldText: {
    fontWeight: "bold",
  },
  divider: {
    height: 1,
    backgroundColor: "#FFFFFF",
    opacity: 0.1,
    marginVertical: moderateScale(12),
  },
});
