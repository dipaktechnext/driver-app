import { colors } from "@/constant/color";
import { StyleSheet, Text, View } from "react-native";

const DocumentViewBtn = ({
  title,
  type,
}: {
  title?: string;
  type?: string;
}) => {
  return (
    <View style={styles.container}>
      <Text style={{ color: colors.primary }}>{title} </Text>
    </View>
  );
};

export default DocumentViewBtn;

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.uploadbtnbg,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: "dashed",
    height: 100,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 5,
  },
});
