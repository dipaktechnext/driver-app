import { photos } from "@/constant/img";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

const UploadBtn = ({
  title,
  onPress,
}: {
  title: string;
  onPress?: () => void;
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
      <TouchableOpacity
        style={styles.uploadButton}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text style={styles.uploadText}>Upload</Text>
        <Image
          source={photos.upload}
          style={styles.uploadIcon}
          resizeMode="cover"
        />
      </TouchableOpacity>
    </View>
  );
};

export default UploadBtn;

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: moderateScale(10),
    backgroundColor: "#5b5757",
    borderRadius: moderateScale(30),
  },
  title: {
    color: "white",
    fontSize: responsiveFont(16),
    fontWeight: "600",
    flexShrink: 1,
    marginRight: moderateScale(10),
  },
  uploadButton: {
    backgroundColor: "#303030",
    gap: moderateScale(5),
    borderRadius: moderateScale(20),
    flexDirection: "row",
    alignItems: "center",
    padding: moderateScale(10),
    justifyContent: "center",
  },
  uploadText: {
    color: "white",
    fontSize: responsiveFont(14),
  },
  uploadIcon: {
    width: moderateScale(20),
    height: moderateScale(20),
  },
});
