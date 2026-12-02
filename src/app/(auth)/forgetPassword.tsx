import CustomButton from "@/component/customButton";
import CustomInput from "@/component/customInput";
import Spacer from "@/component/spacer";
import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Base design width: 375 (standard small iPhone). Everything scales relative to this.
const BASE_WIDTH = 375;

const ForgetPassword = () => {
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

  const styles = makeStyles(width, height, scale);

  const [email, setEmail] = useState(""); // Changed from React.useState to just useState for consistency
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState([]);

  const resetPassword = async () => {
    // Basic frontend validation before making API call

    setLoading(true);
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
        router.push("/(auth)/login");
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Something went wrong.";
      console.log(error?.response?.data.errors.email[0]);

      Alert.alert("Error Occurred", errorMessage); // Removed duplicate alert
      const errorResponse = error.response?.data.errors;
      setError(errorResponse);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ImageBackground
        source={photos.header}
        resizeMode="cover"
        style={styles.headerBackground}
      >
        <Text style={styles.headerTitle}>Forget Password</Text>
      </ImageBackground>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent} // Ensures content stretches nicely
        >
          <Spacer direction="vertical" value={scale(10)} />

          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            img={photos.email}
          />
          {error.email && (
            <Text style={styles.errorText}>{error?.email[0]}</Text>
          )}
          <Spacer direction="vertical" value={scale(10)} />

          {/* Show loader OR button so user can't tap multiple times */}
          {loading ? (
            <ActivityIndicator size={"large"} color={colors.primary} />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Send Reset Link"
              onPress={resetPassword} // Simplified onPress declaration
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ForgetPassword;

const makeStyles = (
  width: number,
  height: number,
  scale: (n: number) => number,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      paddingHorizontal: width * 0.03,
      backgroundColor: "#000",
    },
    headerBackground: {
      width: "100%",
      height: height * 0.2,
      justifyContent: "center",
    },
    headerTitle: {
      position: "absolute",
      top: height * 0.025,
      left: width * 0.1,
      fontSize: scale(20),
      color: "black",
      fontWeight: "400",
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
    errorText: {
      fontSize: scale(15),
      color: "red",
      marginTop: scale(5),
      marginLeft: scale(5),
    },
  });
