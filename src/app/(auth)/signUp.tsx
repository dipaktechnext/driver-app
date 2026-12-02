import CustomButton from "@/component/customButton";
import CustomInput from "@/component/customInput";
import Spacer from "@/component/spacer";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { useSignupStore } from "@/store/signupStore";
import { router } from "expo-router";
import React from "react";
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

const SignUp = () => {
  const { width, height } = useWindowDimensions();

  // scale() scales a size proportionally to screen width, clamped so it
  // doesn't get absurdly big on tablets or absurdly small on tiny phones.
  const scale = React.useCallback(
    (size: number) => {
      const newSize = (width / BASE_WIDTH) * size;
      return Math.max(size * 0.85, Math.min(newSize, size * 1.4));
    },
    [width],
  );

  const styles = makeStyles(width, height, scale);

  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<any>(null); // ✅ Fixed: Changed from "" to null for object handling
  const [passwordVisible, setPasswordVisible] = React.useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] =
    React.useState(false);
  const { setSignupData, getSignupData } = useSignupStore();
  const togglePasswordVisibility = (type: "password" | "confirmPassword") => {
    if (type === "password") {
      setPasswordVisible(!passwordVisible);
    } else {
      setConfirmPasswordVisible(!confirmPasswordVisible);
    }
  };

  const userSignup = async () => {
    setError(null); // Clear previous errors on a new attempt

    setLoading(true);
    try {
      const response = await apiClient.post("register-validation", {
        email: email.trim().toLowerCase(),
        password: password,
        name: name.trim(),
        phone: phone.trim(),
        password_confirmation: confirmPassword,
      });
      console.log(response.data);
      if (response.data && response.data.success) {
        ToastAndroid.show("OTP send to your Email", ToastAndroid.SHORT);
        setSignupData({
          name: name,
          email: email,
          password: password,
          confirmPassword: confirmPassword,
          phone: phone,
        });
        router.push("/(auth)/otpPage");
      }
    } catch (xhrError: any) {
      console.log(xhrError);

      // Safe extraction of backend validation object
      const errorResponse = xhrError.response?.data?.errors;
      if (errorResponse) {
        setError(errorResponse);
      } else {
        const errorMessage =
          xhrError.response?.data?.message || "Something went wrong.";
        Alert.alert("Error", errorMessage);
      }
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
        <Text style={styles.headerTitle}>Sign Up</Text>
      </ImageBackground>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Spacer direction="vertical" value={scale(10)} />
          {/* Name Input */}
          <CustomInput
            placeholder="Name"
            value={name}
            onChangeText={setName}
            img={photos.user}
          />
          {error?.name && <Text style={styles.errorText}>{error.name[0]}</Text>}

          <Spacer direction="vertical" value={scale(10)} />

          {/* Phone Input */}
          <CustomInput
            placeholder="Phone"
            value={phone}
            onChangeText={setPhone}
            img={photos.phone}
          />
          {error?.phone && (
            <Text style={styles.errorText}>{error.phone[0]}</Text>
          )}

          <Spacer direction="vertical" value={scale(10)} />

          {/* Email Input */}
          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            img={photos.email}
          />
          {error?.email && (
            <Text style={styles.errorText}>{error.email[0]}</Text>
          )}

          <Spacer direction="vertical" value={scale(10)} />

          {/* Password Input */}
          <CustomInput
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!passwordVisible}
            img={passwordVisible ? photos.eye : photos.eyeOff}
            onPressIcon={() => togglePasswordVisibility("password")}
          />
          {error?.password && (
            <Text style={styles.errorText}>{error.password[0]}</Text>
          )}

          <Spacer direction="vertical" value={scale(10)} />

          {/* Confirm Password Input */}
          <CustomInput
            placeholder="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!confirmPasswordVisible}
            img={confirmPasswordVisible ? photos.eye : photos.eyeOff}
            onPressIcon={() => togglePasswordVisibility("confirmPassword")}
          />
          {/* Custom frontend cross-match display text placeholder if backend passes confirmation keys */}
          {error?.password_confirmation && (
            <Text style={styles.errorText}>
              {error.password_confirmation[0]}
            </Text>
          )}
          <Spacer direction="vertical" value={scale(15)} />
          {/* Conditional Loader rendering */}
          {loading ? (
            <ActivityIndicator size="large" color="#FFFFFF" />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Sign Up"
              onPress={userSignup} // ✅ Trigger actual API calling logic
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SignUp;

const makeStyles = (
  width: number,
  height: number,
  scale: (n: number) => number,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#000000",
      paddingHorizontal: width * 0.03,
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
      fontSize: scale(26),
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
      color: "red",
      fontSize: scale(14),
      marginTop: scale(5),
      marginLeft: scale(5),
    },
  });
