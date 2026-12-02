import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TaxInfo = () => {
  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Tax Information" backBtn={true} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.tripIdText}>Trip ID: 212301</Text>
            <View style={styles.dateTimeWrap}>
              <Text style={styles.metaText}>Date: 06/06/26</Text>
              <Text style={styles.metaText}>Time: 04:35 PM</Text>
            </View>
          </View>

          <View style={styles.dividerLarge} />

          {/* Toll & Parking Rows */}
          <View style={styles.rowSpaced}>
            <Text style={styles.rowLabel}>Toll Tax</Text>
            <Text style={styles.rowValue}>$ 20.00</Text>
          </View>

          <View style={[styles.rowSpaced, { marginBottom: moderateScale(15) }]}>
            <Text style={styles.rowLabel}>Parking Fare</Text>
            <Text style={styles.rowValue}>$ 05.40</Text>
          </View>

          <View style={styles.dividerSmall} />

          {/* Total Payment */}
          <View style={styles.totalRow}>
            <Text style={styles.totalText}>Total Payment</Text>
            <Text style={styles.totalText}>$ 25.40</Text>
          </View>

          {/* Orange Notes Section */}
          <View style={styles.notesBox}>
            <Text style={styles.notesTitle}>Notes:</Text>
            <Text style={styles.notesBody}>
              As a chauffeur for [Your Company Name], you represent a premium
              transportation brand committed to delivering exceptional service.
              Every journey should reflect professionalism, comfort, safety, and
              attention to detail.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default TaxInfo;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  scrollContent: {
    paddingBottom: moderateScale(100),
    marginHorizontal: moderateScale(10),
  },
  card: {
    backgroundColor: colors.uploadbtnbg,
    padding: moderateScale(12),
    borderRadius: moderateScale(24),
    borderColor: colors.textInputbg,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  tripIdText: {
    fontWeight: "bold",
    color: "white",
    fontSize: responsiveFont(16),
  },
  dateTimeWrap: {
    alignItems: "flex-end",
  },
  metaText: {
    color: "#888",
    fontSize: responsiveFont(13),
  },
  dividerLarge: {
    height: 1,
    marginVertical: moderateScale(15),
    backgroundColor: "#333",
  },
  dividerSmall: {
    height: 1,
    marginVertical: moderateScale(5),
    backgroundColor: "#333",
  },
  rowSpaced: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: moderateScale(12),
  },
  rowLabel: {
    color: "white",
    fontSize: responsiveFont(15),
  },
  rowValue: {
    color: "white",
    fontSize: responsiveFont(15),
    fontWeight: "600",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: moderateScale(10),
  },
  totalText: {
    color: "white",
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },
  notesBox: {
    backgroundColor: "#F29D38",
    padding: moderateScale(16),
    marginTop: moderateScale(20),
    borderRadius: moderateScale(16),
  },
  notesTitle: {
    fontSize: responsiveFont(15),
    fontWeight: "700",
    color: "#000",
    marginBottom: moderateScale(5),
  },
  notesBody: {
    fontSize: responsiveFont(13),
    color: "#000",
    lineHeight: responsiveFont(18),
  },
  btn: {
    paddingVertical: moderateScale(16),
    paddingHorizontal: moderateScale(32),
    borderRadius: moderateScale(28),
  },
  btnStart: {
    backgroundColor: "#F29D38",
  },
  btnStop: {
    backgroundColor: "#F44336",
  },
  titleText: {
    color: "white",
    fontSize: responsiveFont(15),
    fontWeight: "bold",
  },
  btnText: {
    color: "#000",
    fontWeight: "bold",
    fontSize: responsiveFont(16),
  },
});
