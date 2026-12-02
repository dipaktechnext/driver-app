import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import {
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ---------- Responsive imports ----------
import {
  moderateScale,
  responsiveFont
} from "@/utils/responsive";

const ContactUS = () => {
  const ContactInfoItem = ({ icon, title, details, onPress }) => (
    <TouchableOpacity
      onPress={onPress ? onPress : null}
      style={styles.infoRow}
      activeOpacity={0.7}
    >
      <View style={styles.iconContainer}>
        <Image source={icon} style={styles.icon} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.titleText}>{title}</Text>
        <Text style={styles.detailText}>{details}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Contact Us" backBtn={true} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Company Header */}
          <View style={styles.companyHeader}>
            <Text style={styles.companyName}>FIRST-CLASS TRAVEL USA LLC</Text>
            <Text style={styles.companySubtitle}>
              Executive Transportation & Corporate Mobility Solutions
            </Text>
            <Text style={styles.companyLocation}>Queens, New York</Text>
          </View>

          {/* Address */}
          <ContactInfoItem
            icon={require("@/assets/images/location.png")}
            title="Address"
            details="524 S Main St, North Syracuse, NY 13212, United States"
          />

          {/* Phone */}
          <View style={styles.infoRow}>
            <View style={styles.iconContainer}>
              <Image
                source={require("@/assets/images/phone.png")}
                style={styles.icon}
              />
            </View>
            <View style={styles.textContainer}>
              <Text style={styles.titleText}>Phone & WhatsApp</Text>
              <TouchableOpacity
                style={styles.contactItem}
                onPress={() => Linking.openURL("tel:+19293543882")}
              >
                <Text style={styles.contactLabel}>CEO Direct Line</Text>
                <Text style={styles.contactValue}>+1 (929) 354-3882</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.contactItem}
                onPress={() => Linking.openURL("tel:+19297691717")}
              >
                <Text style={styles.contactLabel}>Operations & Dispatch</Text>
                <Text style={styles.contactValue}>+1 (929) 769-1717</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Email */}
          <View style={styles.infoRow}>
            <View style={styles.iconContainer}>
              <Image
                source={require("@/assets/images/email.png")}
                style={styles.icon}
              />
            </View>
            <View style={styles.textContainer}>
              <Text style={styles.titleText}>Email</Text>
              <TouchableOpacity
                style={styles.contactItem}
                onPress={() =>
                  Linking.openURL("mailto:firstclassbooking24@gmail.com")
                }
              >
                <Text style={styles.contactLabel}>Dispatch & Bookings</Text>
                <Text style={styles.contactValue}>
                  firstclassbooking24@gmail.com
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.contactItem}
                onPress={() =>
                  Linking.openURL("mailto:firstclasstravelusallc@gmail.com")
                }
              >
                <Text style={styles.contactLabel}>Contract Inquiries</Text>
                <Text style={styles.contactValue}>
                  firstclasstravelusallc@gmail.com
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.contactItem}
                onPress={() =>
                  Linking.openURL("mailto:fctusabilling@gmail.com")
                }
              >
                <Text style={styles.contactLabel}>Billing & Invoicing</Text>
                <Text style={styles.contactValue}>fctusabilling@gmail.com</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Website */}
          <ContactInfoItem
            icon={require("@/assets/images/website.png")}
            title="Website"
            details="www.firstclasstravelusa.com"
            onPress={() =>
              Linking.openURL("https://www.firstclasstravelusa.com")
            }
          />

          {/* 24/7 Support Banner */}
          <View style={styles.supportBanner}>
            <Text style={styles.supportText}>
              📞 24/7 Corporate Communication Channels Available
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    marginHorizontal: moderateScale(10),
    paddingBottom: moderateScale(20),
  },
  companyHeader: {
    alignItems: "center",
    marginVertical: moderateScale(20),
    padding: moderateScale(15),
    backgroundColor: "#1a1a1a",
    borderRadius: moderateScale(12),
  },
  companyName: {
    color: colors.primary,
    fontSize: responsiveFont(18),
    fontWeight: "bold",
    textAlign: "center",
  },
  companySubtitle: {
    color: "#FFF",
    fontSize: responsiveFont(13),
    textAlign: "center",
    marginTop: moderateScale(4),
    opacity: 0.8,
  },
  companyLocation: {
    color: "#AAA",
    fontSize: responsiveFont(12),
    marginTop: moderateScale(2),
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: moderateScale(15),
    padding: moderateScale(15),
    backgroundColor: "#1a1a1a",
    borderRadius: moderateScale(12),
  },
  iconContainer: {
    width: moderateScale(45),
    height: moderateScale(45),
    borderRadius: moderateScale(22),
    backgroundColor: "#222",
    justifyContent: "center",
    alignItems: "center",
    marginRight: moderateScale(15),
  },
  icon: {
    width: moderateScale(22),
    height: moderateScale(22),
    tintColor: "#FF9500",
  },
  textContainer: {
    flex: 1,
  },
  titleText: {
    color: "#FFF",
    fontSize: responsiveFont(15),
    fontWeight: "bold",
    marginBottom: moderateScale(8),
  },
  detailText: {
    color: "#AAA",
    fontSize: responsiveFont(13),
    lineHeight: moderateScale(20),
  },
  contactItem: {
    backgroundColor: "#222",
    padding: moderateScale(10),
    borderRadius: moderateScale(8),
    marginTop: moderateScale(5),
  },
  contactLabel: {
    color: "#AAA",
    fontSize: responsiveFont(11),
  },
  contactValue: {
    color: "#FFF",
    fontSize: responsiveFont(13),
    fontWeight: "500",
    marginTop: moderateScale(1),
  },
  supportBanner: {
    marginTop: moderateScale(10),
    padding: moderateScale(12),
    backgroundColor: colors.primary,
    borderRadius: moderateScale(10),
  },
  supportText: {
    color: "#000",
    fontSize: responsiveFont(13),
    fontWeight: "bold",
    textAlign: "center",
  },
});

export default ContactUS;
