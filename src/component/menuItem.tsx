import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Image, StyleSheet, Text, TouchableOpacity } from "react-native";

interface MenuProps {
  title: string;
  onPress?: () => void;
}

const MenuItem = ({ title, onPress }: MenuProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.container}
    >
      <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>

      <Image source={photos.forward} style={styles.icon} resizeMode="cover" />
    </TouchableOpacity>
  );
};

export default MenuItem;

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.uploadbtnbg,
    padding: moderateScale(10),
    paddingHorizontal: moderateScale(15),
    borderRadius: moderateScale(30),
    height: moderateScale(50),
  },
  title: {
    color: "#ffffff",
    fontWeight: "500",
    fontSize: responsiveFont(15),
    flexShrink: 1,
    marginRight: moderateScale(10),
  },
  icon: {
    height: moderateScale(20),
    width: moderateScale(30),
  },
});
