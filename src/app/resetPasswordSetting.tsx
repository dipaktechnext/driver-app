import CustomButton from "@/component/customButton";
import CustomHeader from "@/component/customHeader";
import CustomInput from "@/component/customInput";
import Spacer from "@/component/spacer";
import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ---------- Responsive imports ----------
import {
  moderateScale,
  responsiveFont
} from "@/utils/responsive";

const ResetPasswordSetting = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState([]);

  const resetPassword = async () => {
    setLoading(true);
    try {
      const response = await apiClient.post("reset-password", {
        email: email.trim(),
      });

      if (response.data && response.data.success) {
        if (Platform.OS === "android") {
          ToastAndroid.show(
            response.data.message || "Reset link sent!",
            ToastAndroid.SHORT,
          );
        } else {
          Alert.alert("Success", response.data.message || "Reset link sent!");
        }
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Something went wrong.";
      console.log(error?.response?.data.errors.email[0]);

      Alert.alert("Error Occurred", errorMessage);
      const errorResponse = error.response?.data.errors;
      setError(errorResponse);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Change Password" backBtn={true} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            img={photos.email}
          />
          {error.email && (
            <Text style={styles.errorText}>{error?.email[0]}</Text>
          )}
          <Spacer direction="vertical" value={moderateScale(10)} />

          {loading ? (
            <ActivityIndicator size={"large"} color={colors.primary} />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Send Reset Link"
              onPress={resetPassword}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ResetPasswordSetting;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: moderateScale(10),
    backgroundColor: "#000",
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: moderateScale(20),
  },
  errorText: {
    fontSize: responsiveFont(15),
    color: "red",
    marginTop: moderateScale(4),
    marginLeft: moderateScale(4),
  },
});
