import { photos } from "@/constant/img";
import { LinearGradient } from "expo-linear-gradient";
import {
  ColorValue,
  Dimensions,
  Image,
  ImageSourcePropType,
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

interface CustomButtonProps {
  image?: ImageSourcePropType;
  title: string;
  onPress?: () => void;
  btnType: "bordered" | "colored";
  btnColor?: ColorValue;
  textColor?: ColorValue;
}

const CustomButton = ({
  title,
  onPress,
  btnType,
  btnColor,
  image,
  textColor,
}: CustomButtonProps) => {
  return (
    <TouchableOpacity onPress={onPress} style={styles.touchable}>
      {btnType === "bordered" ? (
        <LinearGradient
          colors={["#FFA932", "#E81313"]}
          style={styles.gradientWrapper}
        >
          <View style={styles.borderedInner}>
            <Image
              resizeMode="cover"
              source={photos.loginRounded}
              style={styles.borderedIcon}
            />
            <Text
              style={styles.borderedText}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {title}
            </Text>
          </View>
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.coloredContainer,
            { backgroundColor: btnColor || "#F29D38" },
          ]}
        >
          {image && <Image source={image} style={styles.coloredIcon} />}
          <Text
            style={[styles.coloredText, { color: textColor || "#FFFFFF" }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

export default CustomButton;

const styles = StyleSheet.create({
  touchable: {
    flex: 1,
  },
  gradientWrapper: {
    borderRadius: moderateScale(50),
    height: moderateScale(50),
    padding: moderateScale(2),
  },
  borderedInner: {
    backgroundColor: "#000",
    borderRadius: moderateScale(49),
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    paddingHorizontal: moderateScale(8),
  },
  borderedIcon: {
    width: moderateScale(24),
    height: moderateScale(24),
    marginRight: moderateScale(10),
  },
  borderedText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "bold",
    flexShrink: 1,
  },
  coloredContainer: {
    borderRadius: moderateScale(50),
    height: moderateScale(50),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(4),
    paddingHorizontal: moderateScale(8),
  },
  coloredIcon: {
    height: moderateScale(20),
    width: moderateScale(20),
  },
  coloredText: {
    fontSize: responsiveFont(16),
    fontWeight: "bold",
    flexShrink: 1,
  },
});
