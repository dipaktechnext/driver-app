import { photos } from "@/constant/img";
import {
  Dimensions,
  Image,
  PixelRatio,
  StyleSheet,
  Text,
  View,
} from "react-native";

// ---------- Responsive scaling helpers ----------
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// Base dimensions from a standard 375x812 (iPhone X) design reference
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const scaleWidth = (size: number) => (SCREEN_WIDTH / BASE_WIDTH) * size;
const scaleHeight = (size: number) => (SCREEN_HEIGHT / BASE_HEIGHT) * size;

const moderateScale = (size: number, factor = 0.5) =>
  size + (scaleWidth(size) - size) * factor;

const responsiveFont = (size: number) =>
  Math.round(PixelRatio.roundToNearestPixel(moderateScale(size)));
// ---------------------------------------------------

const CarInfoCard = () => {
  return (
    <View style={styles.container}>
      <Image
        source={photos.carimg}
        style={styles.carImage}
        resizeMode="contain"
      />
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
          Cadillac Escalade ESV
        </Text>
        <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit>
          Plate Number: T745953C
        </Text>
      </View>
    </View>
  );
};

export default CarInfoCard;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: moderateScale(10),
    alignItems: "center",
    marginHorizontal: moderateScale(10),
  },
  carImage: {
    height: moderateScale(60),
    width: moderateScale(60),
  },
  textContainer: {
    flexShrink: 1,
  },
  title: {
    fontWeight: "600",
    fontSize: responsiveFont(17),
    color: "white",
  },
  subtitle: {
    fontWeight: "300",
    fontSize: responsiveFont(12),
    color: "white",
  },
});
