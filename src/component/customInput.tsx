import {
  Dimensions,
  Image,
  ImageSourcePropType,
  PixelRatio,
  StyleSheet,
  TextInput,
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

interface CustomInputProps {
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  secureTextEntry?: boolean;
  onPressIcon?: () => void;
  img: ImageSourcePropType;
}

const CustomInput = (props: CustomInputProps) => {
  return (
    <View style={styles.container}>
      <TextInput
        numberOfLines={1}
        placeholder={props.placeholder}
        placeholderTextColor={"white"}
        cursorColor={"#fff"}
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        secureTextEntry={props.secureTextEntry}
        importantForAutofill="no"
      />
      <TouchableOpacity
        style={styles.iconButton}
        onPress={props.onPressIcon}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Image source={props.img} style={styles.icon} resizeMode="cover" />
      </TouchableOpacity>
    </View>
  );
};

export default CustomInput;

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#5b5757",
    padding: moderateScale(10),
    borderRadius: moderateScale(50),
    paddingRight: moderateScale(44), // room for the absolutely-positioned icon
    justifyContent: "center",
  },
  input: {
    color: "white",
    fontSize: responsiveFont(16),
    paddingVertical: moderateScale(4),
  },
  iconButton: {
    position: "absolute",
    right: moderateScale(15),
    top: moderateScale(15),
    alignSelf: "flex-end",
  },
  icon: {
    height: moderateScale(30),
    width: moderateScale(32),
  },
});
