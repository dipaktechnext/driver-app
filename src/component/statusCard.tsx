import { colors } from "@/constant/color";
import { moderateScale, responsiveFont, screenWidth } from "@/utils/responsive";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: any; // Optional banaya, kyunki use nahi kar rahe
}

const StatusCard: React.FC<StatCardProps> = ({ label, value }) => {
  const isVerySmall = screenWidth < 375;

  return (
    <LinearGradient
      colors={["#1A1A1A", "#0D0D0D"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.cardContainer}
    >
      {/* Glow Effect
      <View style={styles.glowOverlay} />

      {/* Shine Effect */}
      {/* <View style={styles.shineEffect} /> */}

      {/* Border Glow */}
      <View style={styles.borderGlow} />

      <View style={styles.textSection}>
        <Text
          style={[styles.labelStyle, isVerySmall && styles.labelSmall]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {label}
        </Text>
        <Text
          style={[styles.valueStyle, isVerySmall && styles.valueSmall]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {typeof value === "number" && label === "Total Earnings"
            ? `$${value}`
            : value}
        </Text>
      </View>

      {/* Bottom accent line */}
      <View style={styles.accentLine} />
    </LinearGradient>
  );
};

export default StatusCard;

const styles = StyleSheet.create({
  cardContainer: {
    width: "48%",
    borderRadius: moderateScale(16),
    paddingHorizontal: moderateScale(6),
    paddingVertical: moderateScale(18),
    minHeight: moderateScale(85),
    marginBottom: moderateScale(8),
    // Shadow for depth
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(242, 157, 56, 0.15)",
  },
  glowOverlay: {
    position: "absolute",
    top: -40,
    right: -40,
    width: moderateScale(80),
    height: moderateScale(80),
    borderRadius: moderateScale(40),
    backgroundColor: "rgba(242, 157, 56, 0.08)",
  },
  shineEffect: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "45%",
    backgroundColor: "rgba(242, 157, 56, 0.04)",
    borderTopLeftRadius: moderateScale(16),
    borderTopRightRadius: moderateScale(16),
  },
  borderGlow: {
    position: "absolute",
    top: -1,
    left: -1,
    right: -1,
    bottom: -1,
    borderRadius: moderateScale(16),
    borderWidth: 1,
    borderColor: "rgba(242, 157, 56, 0.08)",
  },
  textSection: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  labelStyle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: responsiveFont(12),
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: moderateScale(4),
    textAlign: "center",
  },
  labelSmall: {
    fontSize: responsiveFont(8),
    letterSpacing: 0.5,
  },
  valueStyle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(24),
    fontWeight: "800",
    textAlign: "center",
  },
  valueSmall: {
    fontSize: responsiveFont(17),
  },
  accentLine: {
    position: "absolute",
    bottom: 0,
    left: "25%",
    right: "25%",
    height: moderateScale(2.5),
    backgroundColor: colors.primary,
    borderRadius: moderateScale(2),
    opacity: 0.4,
  },
});
