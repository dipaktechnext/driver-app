import CustomButton from "@/component/customButton";
import CustomInput from "@/component/customInput";
import Spacer from "@/component/spacer";
import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { getFCMTokenForLogin } from "@/services/NotificationService"; // ✅ CHANGE: Naya import
import { useUserStore } from "@/store/userStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react"; // ✅ CHANGE: useEffect hataya
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BASE_WIDTH = 375;

const Login = () => {
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  const scale = useCallback(
    (size: number) => {
      const newSize = (width / BASE_WIDTH) * size;
      return Math.max(size * 0.85, Math.min(newSize, size * 1.4));
    },
    [width],
  );

  const styles = makeStyles(width, height, scale);
  const reviewStyles = makeReviewStyles(scale);
  const docStyles = makeDocStyles(scale);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [documentsError, setDocumentsError] = useState(null);
  const [accessTokenError, setAccessTokenError] = useState("");
  const [isUnderReview, setIsUnderReview] = useState(false);
  // ✅ CHANGE: Token loading state hataya, ab login ke time hi token milega
  const { setUser } = useUserStore();

  const togglePasswordVisibility = useCallback(() => {
    setPasswordVisible((prev) => !prev);
  }, []);

  const handleLoginError = useCallback((xhrError) => {
    const errorMessage =
      xhrError.response?.data?.message || "Something went wrong.";
    const responseData = xhrError.response?.data;

    console.log("Login error details:", responseData);

    if (responseData?.documents) {
      const documents = responseData.documents;
      const documentFields = [
        "chauffeur_licence_approved",
        "diamond_sticker_approved",
        "inspection_sticker_approved",
        "insurance_document_approved",
        "tlc_licence_approved",
        "vehicle_registration_approved",
      ];

      const allRejected = documentFields.every(
        (field) => documents[field] === 0,
      );

      if (allRejected) {
        setIsUnderReview(true);
        setDocumentsError(null);
        setAccessTokenError("");
      } else {
        setDocumentsError(documents);
        setAccessTokenError(responseData.access_token || "");
        setIsUnderReview(false);
      }
    }

    if (responseData?.errors) {
      setError(responseData.errors);
    }

    Alert.alert("Login Failed", errorMessage);
    console.error("Login error:", errorMessage);
  }, []);

  const loginUser = async () => {
    setError(null);
    setDocumentsError(null);
    setIsUnderReview(false);
    setLoading(true);

    try {
      // ✅ CHANGE: Login ke time fresh token lo
      const fcmToken = await getFCMTokenForLogin();

      if (!fcmToken) {
        Alert.alert(
          "Error",
          "Unable to get device token. Please check:\n" +
            "1. Your device has internet connection\n" +
            "2. Notification permissions are granted\n" +
            "3. Try restarting the app",
        );
        setLoading(false);
        return;
      }

      console.log(
        "✅ Fresh FCM Token for login:",
        fcmToken.substring(0, 20) + "...",
      );

      // Prepare login payload
      const loginData = {
        email: email.trim().toLowerCase(),
        password: password.trim(),
        fcmToken: fcmToken, // ✅ Fresh token
      };

      console.log("Attempting login with email:", loginData.email);

      const response = await apiClient.post("login", loginData);

      console.log("Login response:", response.data);

      if (response.data && response.data.success) {
        const { access_token, user } = response.data.data;

        console.log("Login successful for user:", user.email);

        setUser({
          userName: user.name,
          userEmail: user.email,
          userPhone: user.phone,
          userProfilePic: user.profile_photo,
          userToken: access_token,
          userId: user.id,
        });

        await AsyncStorage.multiSet([
          ["access_token", access_token],
          ["user_info", JSON.stringify(user)],
          ["user_email", user.email],
          ["login_timestamp", Date.now().toString()],
        ]);

        router.replace("/(tabs)/home");
        console.log("Navigation to home completed");
      } else {
        console.log("Login failed response:", response.data?.message);
      }
    } catch (xhrError) {
      handleLoginError(xhrError);
      console.error("Full login error:", {
        message: xhrError.message,
        response: xhrError.response?.data,
        status: xhrError.response?.status,
        config: xhrError.config,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReuploadPress = useCallback(() => {
    setDocumentsError(null);
    router.push({
      pathname: "/(auth)/documentStatus",
      params: {
        accessToken: accessTokenError || "",
        docDetails: JSON.stringify(documentsError),
      },
    });
  }, [accessTokenError, documentsError, router]);

  const handleManageDocuments = useCallback(() => {
    router.push({
      pathname: "/(auth)/documentStatus",
      params: {
        docDetails: JSON.stringify(documentsError),
      },
    });
  }, [documentsError, router]);

  const handleForgotPassword = useCallback(() => {
    setEmail("");
    setPassword("");
    setError(null);
    router.push("/(auth)/forgetPassword");
  }, [router]);

  const handleSignUp = useCallback(() => {
    setEmail("");
    setError(null);
    setPassword("");
    router.push("/(auth)/signUp");
  }, [router]);

  // ✅ CHANGE: Token loading state hataya, ab seedha login screen dikhegi

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ImageBackground
        source={photos.header}
        resizeMode="cover"
        style={styles.headerBackground}
      >
        <Text style={styles.headerTitle}>Login</Text>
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

          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            img={photos.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {error?.email && (
            <Text style={styles.errorText}>{error.email[0]}</Text>
          )}

          <Spacer direction="vertical" value={scale(10)} />

          <CustomInput
            img={passwordVisible ? photos.eye : photos.eyeOff}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!passwordVisible}
            onPressIcon={togglePasswordVisibility}
          />
          {error?.password && (
            <Text style={styles.errorText}>{error.password[0]}</Text>
          )}

          <View style={styles.actionRow}>
            <TouchableOpacity onPress={handleForgotPassword}>
              <Text style={styles.actionText}>Forgot Password</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleSignUp}>
              <Text style={styles.actionText}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          <Spacer direction="vertical" value={scale(15)} />

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator
                size="large"
                color={colors?.primary || "#F29D38"}
              />
              <Text style={styles.loadingSubText}>Logging in...</Text>
            </View>
          ) : (
            <CustomButton
              btnType="bordered"
              title="Sign In"
              onPress={loginUser}
            />
          )}

          {/* ✅ CHANGE: Debug text optional rakha hai */}
          {__DEV__ && (
            <Text style={styles.debugTokenText}>
              Token will be fetched on login
            </Text>
          )}

          {/* Under Review Message */}
          {isUnderReview && (
            <View style={reviewStyles.container}>
              <View style={reviewStyles.iconContainer}>
                <Text style={reviewStyles.icon}>⏳</Text>
              </View>
              <Text style={reviewStyles.title}>Account Under Review</Text>
              <Text style={reviewStyles.message}>
                Your account is currently under review. Please wait for approval
                from our team. We will notify you once the review is complete.
              </Text>
              <View style={reviewStyles.statusContainer}>
                <View style={reviewStyles.statusDot} />
                <Text style={reviewStyles.statusText}>
                  Status: Pending Review
                </Text>
              </View>
            </View>
          )}

          {/* Document Status UI */}
          {documentsError && !isUnderReview && (
            <View style={docStyles.panel}>
              <View style={docStyles.banner}>
                <View style={docStyles.bannerRow}>
                  <View style={docStyles.pulse} />
                  <Text style={docStyles.bannerLabel}>Action required</Text>
                </View>
                <Text style={docStyles.bannerMsg}>
                  Some documents were rejected. Please re-upload to continue.
                </Text>
              </View>
              <Text style={docStyles.sectionLabel}>Re-upload required</Text>

              {Object.keys(documentsError).map((key, i) => {
                if (!key.endsWith("_approved") || documentsError[key] !== 0)
                  return null;
                const noteKey = key.replace("_approved", "_note");
                const note = documentsError[noteKey] || null;
                const docName = key
                  .replace("_approved", "")
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase());
                return (
                  <View
                    key={key}
                    style={[docStyles.docRow, i === 0 && { borderTopWidth: 0 }]}
                  >
                    <View style={docStyles.iconBox}>
                      <Text style={docStyles.iconLetter}>{docName[0]}</Text>
                    </View>

                    <View style={docStyles.docInfo}>
                      <Text style={docStyles.docName}>{docName}</Text>
                      {note && (
                        <Text style={docStyles.docNote}>Reason: {note}</Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={docStyles.pill}
                      activeOpacity={0.7}
                      onPress={handleReuploadPress}
                    >
                      <Text style={docStyles.pillText}>Re-upload</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
              <TouchableOpacity
                style={docStyles.cta}
                activeOpacity={0.7}
                onPress={handleManageDocuments}
              >
                <Text style={docStyles.ctaText}>Manage all documents</Text>
                <Text style={docStyles.ctaArrow}>→</Text>
              </TouchableOpacity>
            </View>
          )}

          <Spacer direction="vertical" value={scale(20)} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default Login;

// ---- Styles for Under Review component (now a function of scale) ----
const makeReviewStyles = (scale: (n: number) => number) =>
  StyleSheet.create({
    container: {
      marginTop: scale(20),
      padding: scale(20),
      borderRadius: scale(14),
      backgroundColor: "#0D0D0D",
      borderWidth: 1,
      borderColor: "#F29D3840",
      alignItems: "center",
    },
    iconContainer: {
      width: scale(60),
      height: scale(60),
      borderRadius: scale(30),
      backgroundColor: "#F29D3812",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: scale(12),
      borderWidth: 1,
      borderColor: "#F29D3830",
    },
    icon: {
      fontSize: scale(30),
    },
    title: {
      fontSize: scale(18),
      fontWeight: "600",
      color: "#F29D38",
      marginBottom: scale(8),
    },
    message: {
      fontSize: scale(14),
      color: "#ffffff88",
      textAlign: "center",
      lineHeight: scale(22),
      marginBottom: scale(16),
    },
    statusContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#F29D380D",
      paddingHorizontal: scale(16),
      paddingVertical: scale(8),
      borderRadius: scale(20),
      borderWidth: 1,
      borderColor: "#F29D3830",
    },
    statusDot: {
      width: scale(8),
      height: scale(8),
      borderRadius: scale(4),
      backgroundColor: "#F29D38",
      marginRight: scale(8),
    },
    statusText: {
      fontSize: scale(12),
      color: "#F29D38",
      fontWeight: "500",
    },
  });

// ---- Styles for the document status panel (now a function of scale) ----
const makeDocStyles = (scale: (n: number) => number) =>
  StyleSheet.create({
    panel: {
      marginTop: scale(20),
      borderRadius: scale(14),
      borderWidth: 0.5,
      borderColor: "#F29D3840",
      borderLeftWidth: 3,
      borderLeftColor: "#F29D38",
      backgroundColor: "#0D0D0D",
      overflow: "hidden",
    },
    banner: {
      paddingHorizontal: scale(14),
      paddingVertical: scale(14),
      borderBottomWidth: 0.5,
      borderBottomColor: "#1a1a1a",
    },
    bannerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: scale(8),
      marginBottom: scale(5),
    },
    pulse: {
      width: scale(8),
      height: scale(8),
      borderRadius: scale(4),
      backgroundColor: "#F29D38",
    },
    bannerLabel: {
      fontSize: scale(11),
      fontWeight: "600",
      color: "#F29D38",
      letterSpacing: 0.7,
      textTransform: "uppercase",
    },
    bannerMsg: {
      fontSize: scale(13),
      color: "#ffffff88",
      lineHeight: scale(20),
      paddingLeft: scale(16),
    },
    sectionLabel: {
      fontSize: scale(10),
      fontWeight: "500",
      color: "#ffffff33",
      textTransform: "uppercase",
      letterSpacing: 0.7,
      paddingHorizontal: scale(14),
      paddingTop: scale(12),
      paddingBottom: scale(6),
    },
    docRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: scale(14),
      paddingVertical: scale(10),
      borderTopWidth: 0.5,
      borderTopColor: "#161616",
      gap: scale(10),
    },
    iconBox: {
      width: scale(32),
      height: scale(32),
      borderRadius: scale(8),
      backgroundColor: "#F29D3812",
      borderWidth: 0.5,
      borderColor: "#F29D3830",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    iconLetter: {
      fontSize: scale(13),
      fontWeight: "500",
      color: "#F29D38",
    },
    docInfo: {
      flex: 1,
      minWidth: 0,
    },
    docName: {
      fontSize: scale(13),
      fontWeight: "500",
      color: "#FFFFFF",
      marginBottom: 1,
    },
    docNote: {
      fontSize: scale(11),
      color: "#F29D3899",
    },
    pill: {
      paddingHorizontal: scale(11),
      paddingVertical: scale(5),
      borderRadius: scale(6),
      borderWidth: 0.5,
      borderColor: "#F29D3855",
      backgroundColor: "#F29D380D",
      flexShrink: 0,
    },
    pillText: {
      fontSize: scale(11),
      fontWeight: "500",
      color: "#F29D38",
    },
    cta: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: scale(14),
      paddingVertical: scale(12),
      borderTopWidth: 0.5,
      borderTopColor: "#161616",
    },
    ctaText: {
      fontSize: scale(13),
      fontWeight: "500",
      color: "#ffffff88",
    },
    ctaArrow: {
      fontSize: scale(15),
      color: "#F29D38",
    },
  });

// ---- Main styles (now a function of width, height, and scale) ----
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
    centerContent: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    keyboardView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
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
    loadingText: {
      color: "#FFFFFF",
      fontSize: scale(16),
      marginTop: scale(10),
    },
    loadingSubText: {
      color: "#ffffff66",
      fontSize: scale(12),
      marginTop: scale(5),
    },
    actionRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: scale(10),
      marginHorizontal: scale(5),
    },
    actionText: {
      color: "#FFFFFFBA",
      fontSize: scale(16),
    },
    errorText: {
      fontSize: scale(14),
      color: "red",
      marginTop: scale(5),
      marginLeft: scale(5),
    },
    loadingContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: scale(10),
    },
    debugTokenText: {
      color: "#ffffff44",
      fontSize: scale(10),
      textAlign: "center",
      marginTop: scale(10),
    },
  });
