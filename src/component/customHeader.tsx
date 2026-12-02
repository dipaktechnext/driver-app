import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import { useRouter } from "expo-router";
import React from "react";
import {
  Dimensions,
  Image,
  PixelRatio,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

interface HeaderProps {
  title: string;
  backBtn?: boolean;
}

const CustomHeader: React.FC<HeaderProps> = ({ title, backBtn = false }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Platform.OS === "ios" ? insets.top : 10,
          height: Platform.OS === "ios" ? 44 + insets.top : 56,
        },
      ]}
    >
      {/* Left Section */}
      <View style={styles.leftSection}>
        {backBtn && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.back()}
            style={styles.backButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Image
              source={photos.back}
              style={styles.backIcon}
              resizeMode="cover"
              tintColor={colors.primary}
            />
          </TouchableOpacity>
        )}
        <Text
          style={[styles.title, { marginLeft: backBtn ? moderateScale(8) : 0 }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {title}
        </Text>
      </View>

      {/* Right Side: Profile */}
      <TouchableOpacity
        activeOpacity={0.8}
        style={styles.profileContainer}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <View style={styles.avatarCircle}>
          <Image
            source={photos.hatchBack || photos.home}
            style={styles.avatarIcon}
            resizeMode="contain"
          />
        </View>
      </TouchableOpacity>
    </View>
  );
};

export default CustomHeader;

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#000000",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: moderateScale(16),
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: moderateScale(8),
  },
  backButton: {
    paddingVertical: moderateScale(4),
    paddingRight: moderateScale(4),
    justifyContent: "center",
    alignItems: "center",
  },
  backIcon: {
    width: moderateScale(28),
    height: moderateScale(28),
  },
  title: {
    color: colors.primary || "#F39E3A",
    fontWeight: "600",
    fontSize: responsiveFont(22),
    flexShrink: 1,
  },
  profileContainer: {
    justifyContent: "center",
    alignItems: "center",
    marginLeft: moderateScale(4),
  },
  avatarCircle: {
    backgroundColor: "#F4FAF6",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
  },
  avatarIcon: {
    tintColor: "#000000",
    width: moderateScale(26),
    height: moderateScale(26),
  },
});
