import { Dimensions, PixelRatio } from "react-native";

// ---------- Responsive scaling helpers ----------
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// Base dimensions from a standard 375x812 (iPhone X) design reference
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

export const scaleWidth = (size: number) => (SCREEN_WIDTH / BASE_WIDTH) * size;
export const scaleHeight = (size: number) =>
  (SCREEN_HEIGHT / BASE_HEIGHT) * size;

// Blends raw width-scaling with a damping factor so spacing/sizes don't
// grow too aggressively on tablets/large screens. factor=0 => no scaling,
// factor=1 => full linear scaling.
export const moderateScale = (size: number, factor = 0.5) =>
  size + (scaleWidth(size) - size) * factor;

export const responsiveFont = (size: number) =>
  Math.round(PixelRatio.roundToNearestPixel(moderateScale(size)));
// ---------------------------------------------------
