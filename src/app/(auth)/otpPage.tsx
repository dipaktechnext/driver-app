import CustomButton from "@/component/customButton";
import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { useSignupStore } from "@/store/signupStore";
import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Base design width: 375 (standard small iPhone). Everything scales relative to this.
const BASE_WIDTH = 375;
const OtpPage = () => {
  const { width, height } = useWindowDimensions();
  // scale() scales a size proportionally to screen width, clamped so it
  // doesn't get absurdly big on tablets or absurdly small on tiny phones.

  const scale = useCallback(
    (size: number) => {
      const newSize = (width / BASE_WIDTH) * size;
      return Math.max(size * 0.85, Math.min(newSize, size * 1.4));
    },
    [width],
  );
  0;

  const styles = makeStyles(width, height, scale);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  const otpInputs = useRef<(TextInput | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const { getSignupData } = useSignupStore();
  const signupData = getSignupData();
  const handleOtpChange = (text: string, index: number) => {
    // Only allow numbers
    const cleaned = text.replace(/[^0-9]/g, "");
    const newOtp = [...otp];
    newOtp[index] = cleaned.substring(cleaned.length - 1);
    setOtp(newOtp);

    // Clear error when typing
    if (error) {
      setError(null);
    }

    // Auto move to next input
    if (cleaned && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    // Handle backspace
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      const newOtp = [...otp];
      newOtp[index - 1] = "";
      setOtp(newOtp);
      otpInputs.current[index - 1]?.focus();
    }
  };

  const resendOtp = async () => {
    try {
      const response = await apiClient.post("resend-otp", {
        email: signupData.email,
      });
      if (response.data && response.data.success) {
        ToastAndroid.show(
          response.data.message || "OTP resent!",
          ToastAndroid.SHORT,
        );
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Something went wrong.";
      Alert.alert("Error Occurred", errorMessage);
    }
  };

  const verifyOtp = async () => {
    setError(null);
    const otpString = otp.join("");

    if (otpString.length < 6) {
      Alert.alert("Validation Error", "Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post("verify-otp", {
        email: signupData.email,
        otp: otpString,
      });

      if (response.data) {
        setOtp(["", "", "", "", "", ""]);
        router.push("/(auth)/documentUpload");
      }
    } catch (xhrError: any) {
      console.log(xhrError);

      const errorResponse = xhrError.response?.data?.errors;
      if (errorResponse) {
        setError(errorResponse);
      } else {
        const responseError =
          xhrError?.response?.data?.message || "Something went wrong.";
        Alert.alert("Error Occurred", responseError);
      }
    } finally {
      setLoading(false);
    }
  };

  // Check if there's any error
  const hasError = error?.otp || error?.email;

  return (
    <SafeAreaView style={styles.container}>
      <ImageBackground
        source={photos.header}
        resizeMode="cover"
        style={styles.headerImage}
      >
        <Text style={styles.headerTitle}>OTP-Verification</Text>
      </ImageBackground>

      <View style={styles.content}>
        {/* OTP Input Boxes */}
        <View style={styles.otpContainer}>
          {otp.map((digit, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={1}
              onPress={() => otpInputs.current[index]?.focus()}
              style={[
                styles.otpWrapper,
                digit ? styles.otpWrapperFilled : null,
                focusedIndex === index ? styles.otpWrapperFocused : null,
                // 🔴 Sabhi input fields ko red color jab bhi error ho
                hasError ? styles.otpWrapperError : null,
              ]}
            >
              <TextInput
                ref={(ref) => (otpInputs.current[index] = ref)}
                style={[
                  styles.otpInput,
                  digit ? styles.otpInputFilled : null,
                  // 🔴 Text color bhi red ho sakta hai agar error ho
                  hasError ? styles.otpInputErrorText : null,
                ]}
                value={digit}
                onChangeText={(text) => handleOtpChange(text, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                onFocus={() => setFocusedIndex(index)}
                onBlur={() => setFocusedIndex(null)}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                placeholder="0"
                placeholderTextColor="#555555"
              />
              {/* {digit && <View style={[hasError && styles.otpDotError]} />} */}
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          onPress={resendOtp}
          style={{ alignSelf: "center", marginBottom: 20 }}
        >
          <Text style={styles.resendOtpText}>Resend OTP</Text>
        </TouchableOpacity>
        {/* Error Messages */}
        {error?.otp && <Text style={styles.errorText}>{error.otp[0]}</Text>}
        {error?.email && <Text style={styles.errorText}>{error.email[0]}</Text>}

        {/* Submit Button */}
        <View style={styles.buttonContainer}>
          {loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary || "#FFFFFF"}
            />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Submit"
              onPress={verifyOtp}
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default OtpPage;

const makeStyles = (
  width: number,
  height: number,
  scale: (n: number) => number,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#000000",
    },
    headerImage: {
      width: "100%",
      height: height * 0.2,
      justifyContent: "center",
    },
    headerTitle: {
      position: "absolute",
      top: height * 0.025,
      left: width * 0.1,
      fontSize: scale(26),
      color: "black",
      fontWeight: "400",
    },
    content: {
      flex: 1,
      paddingHorizontal: width * 0.05,
      paddingTop: scale(30),
    },
    resendOtpText: {
      color: colors.primary,
      fontSize: scale(16),
      fontWeight: "600",
    },
    otpContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: scale(10),
      marginBottom: scale(20),
    },
    otpWrapper: {
      flex: 1,
      height: scale(60),
      backgroundColor: "#1A1A1A",
      borderRadius: scale(12),
      borderWidth: 2,
      borderColor: "#2A2A2A",
      justifyContent: "center",
      alignItems: "center",
    },
    otpWrapperFilled: {
      borderColor: colors.primary,
      backgroundColor: "rgba(229, 124, 35, 0.08)",
    },
    otpWrapperFocused: {
      borderColor: colors.primary,
      borderWidth: 2,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 4,
    },
    // 🔴 Error style - Saare input fields red ho jayenge
    otpWrapperError: {
      borderColor: "#FF3B30",
      borderWidth: 2,
      backgroundColor: "rgba(255, 59, 48, 0.05)",
    },
    otpInput: {
      width: "100%",
      height: "100%",
      textAlign: "center",
      fontSize: scale(22),
      fontWeight: "700",
      color: "#FFFFFF",
      padding: 0,
    },
    otpInputFilled: {
      color: colors.primary,
    },
    // 🔴 Error text color
    otpInputErrorText: {
      color: "#FF3B30",
    },
    otpDot: {
      position: "absolute",
      bottom: scale(8),
      width: scale(6),
      height: scale(6),
      borderRadius: scale(3),
      backgroundColor: colors.primary,
    },
    // 🔴 Error dot color
    otpDotError: {
      backgroundColor: "#FF3B30",
    },
    errorText: {
      color: "#FF3B30",
      fontSize: scale(14),
      marginBottom: scale(15),
      textAlign: "center",
    },
    buttonContainer: {
      width: "100%",
      marginTop: scale(10),
    },
  });
