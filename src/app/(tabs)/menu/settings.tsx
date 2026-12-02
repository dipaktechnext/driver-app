import CustomHeader from "@/component/customHeader";
import MenuItem from "@/component/menuItem";
import Spacer from "@/component/spacer";
import apiClient from "@/services/api";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Platform, StyleSheet, ToastAndroid, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const Settings = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [email, setEmail] = useState("");

  // Validate Email
  const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Reset Password (No API, just show message)
  const handlePasswordReset = async () => {
    try {
      const response = await apiClient.post("reset-password", {
        email: email.trim(),
      });

      if (response.data && response.data.success) {
        // Cross-platform notification handler
        if (Platform.OS === "android") {
          ToastAndroid.show(
            response.data.message || "Reset link sent!",
            ToastAndroid.SHORT,
          );
        } else {
          Alert.alert("Success", response.data.message || "Reset link sent!");
        }
        setModalVisible(false);
        setEmail("");
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Something went wrong.";
      Alert.alert("Error Occurred", errorMessage); // Removed duplicate alert
      const errorResponse = error.response?.data.errors;
      setError(errorResponse);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <CustomHeader backBtn={true} title="Settings" />

      <Spacer direction="vertical" value={20} />

      <View style={styles.menuWrapper}>
        {/* Change Password */}
        <MenuItem
          title="Change Password"
          onPress={() => router.push("/resetPasswordSetting")}
        />
        <Spacer direction="vertical" value={10} />

        {/* Contact Us */}
        <MenuItem
          title="Contact Us"
          onPress={() => router.push("/contactUs")}
        />
        <Spacer direction="vertical" value={10} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#000000",
  },
  menuWrapper: {
    marginHorizontal: moderateScale(10),
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  modalView: {
    width: "90%",
    backgroundColor: "#1a1a1a",
    padding: moderateScale(25),
    borderRadius: moderateScale(20),
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(10),
  },
  modalTitle: {
    color: "#FFF",
    fontSize: responsiveFont(20),
    fontWeight: "bold",
  },
  closeButton: {
    padding: moderateScale(5),
  },
  closeButtonText: {
    color: "#666",
    fontSize: responsiveFont(20),
  },
  modalDescription: {
    color: "#AAA",
    fontSize: responsiveFont(14),
    marginBottom: moderateScale(20),
    lineHeight: responsiveFont(20),
  },
  input: {
    backgroundColor: "#222",
    color: "#FFF",
    padding: moderateScale(15),
    borderRadius: moderateScale(12),
    fontSize: responsiveFont(16),
    borderWidth: 1,
    borderColor: "#333",
    marginBottom: moderateScale(20),
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: moderateScale(10),
  },
  modalButton: {
    flex: 1,
    padding: moderateScale(14),
    borderRadius: moderateScale(12),
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButton: {
    backgroundColor: "#333",
  },
  cancelButtonText: {
    color: "#FFF",
    fontSize: responsiveFont(16),
    fontWeight: "500",
  },
  sendButton: {
    backgroundColor: "#FF9500",
  },
  sendButtonText: {
    color: "#000",
    fontSize: responsiveFont(16),
    fontWeight: "bold",
  },
});

export default Settings;
