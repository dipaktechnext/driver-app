import CustomButton from "@/component/customButton";
import CustomInput from "@/component/customInput";
import Spacer from "@/component/spacer";
import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import apiClient from "@/services/api";
import { getFCMToken } from "@/services/NotificationService";
import { useUserStore } from "@/store/userStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const Login = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [documentsError, setDocumentsError] = useState(null);
  const [accessTokenError, setAccessTokenError] = useState("");
  const [isUnderReview, setIsUnderReview] = useState(false);
  const [fcmToken, setFcmToken] = useState(null);
  const [tokenLoading, setTokenLoading] = useState(true);
  const { setUser } = useUserStore();

  // Get FCM token on component mount
  useEffect(() => {
    const getToken = async () => {
      try {
        const token = await getFCMToken();
        setFcmToken(token);
        console.log("FCM Token obtained:", token);
      } catch (error) {
        console.error("Failed to get FCM token:", error);
      } finally {
        setTokenLoading(false);
      }
    };
    getToken();
  }, []);

  const togglePasswordVisibility = () => {
    setPasswordVisible(!passwordVisible);

  };
    
  const handleLoginError = (xhrError) => {
    const errorMessage =
      xhrError.response?.data?.message || "Something went wrong.";
    const responseData = xhrError.response?.data;

    // Handle document errors
    if (responseData?.documents) {
      const documents = responseData.documents;

      // Check if all documents are rejected (approved = 0)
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

    // Handle validation errors
    if (responseData?.errors) {
      setError(responseData.errors);
    }

    // Show error alert
    Alert.alert("Login Failed", errorMessage);
    console.error("Login error:", errorMessage);
  };

  const loginUser = async () => {
    // Validate inputs
    if (!email.trim()) {
      Alert.alert("Validation Error", "Please enter your email");
      return;
    }
    if (!password.trim()) {
      Alert.alert("Validation Error", "Please enter your password");
      return;
    }

    // Check if FCM token is available
    if (!fcmToken) {
      Alert.alert("Error", "Unable to get device token. Please try again.");
      return;
    }

    setError(null);
    setDocumentsError(null);
    setIsUnderReview(false);
    setLoading(true);

    try {
      const response = await apiClient.post("login", {
        email: email.trim().toLowerCase(),
        password: password,
        fcmToken: fcmToken,
      });

      if (response.data && response.data.success) {
        const { access_token, user } = response.data.data;

        console.log("Login successful:", user);

        // Save user data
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
        ]);

        router.replace("/(tabs)/home");
        console.log("Login successful, data saved!");
      } else {
        Alert.alert(
          "Login Failed",
          response.data?.message || "Invalid credentials",
        );
      }
    } catch (xhrError) {
      handleLoginError(xhrError);
    } finally {
      setLoading(false);
    }
  };

  const handleReuploadPress = () => {
    setDocumentsError(null);
    router.push({
      pathname: "/(auth)/documentStatus",
      params: {
        accessToken: accessTokenError || "",
        docDetails: JSON.stringify(documentsError),
      },
    });
  };

  const handleManageDocuments = () => {
    router.push({
      pathname: "/(auth)/documentStatus",
      params: {
        docDetails: JSON.stringify(documentsError),
      },
    });
  };

  // Render loading state while getting FCM token
  if (tokenLoading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={colors?.primary || "#F29D38"} />
        <Text style={{ color: "#fff", marginTop: 10 }}>Initializing...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle={"light-content"} />
      <ImageBackground style={{ height: 150 }}>
        <Image source={photos.header} resizeMethod="auto" resizeMode="none" />
        <Text
          style={{
            position: "absolute",
            top: 20,
            left: 40,
            fontSize: 20,
            color: "black",
            fontWeight: "400",
          }}
        >
          Login
        </Text>
      </ImageBackground>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <Spacer direction="vertical" value={10} />
          <CustomInput
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            img={photos.email}
          />
          {error?.email && (
            <Text style={styles.errorText}>{error.email[0]}</Text>
          )}
          <Spacer direction="vertical" value={10} />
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
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 10,
              marginHorizontal: 5,
            }}
          >
            <TouchableOpacity
              onPress={() => {
                setEmail("");
                setPassword("");
                setError(null);
                router.push("/(auth)/forgetPassword");
              }}
            >
              <Text style={styles.txt}>Forgot Password</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                router.push("/(auth)/signUp");
                setEmail("");
                setError(null);
                setPassword("");
              }}
            >
              <Text style={styles.txt}>Sign Up</Text>
            </TouchableOpacity>
          </View>
          <Spacer direction="vertical" value={15} />
          {loading ? (
            <ActivityIndicator
              size={"large"}
              color={colors?.primary || "#FFFFFF"}
            />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Sign In"
              onPress={loginUser}
            />
          )}

          {/* Show Under Review Message when all documents are rejected */}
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

          {/* Show Document Status UI when some documents are approved/rejected */}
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default Login;

// Styles for Under Review component
const reviewStyles = StyleSheet.create({
  container: {
    marginTop: 20,
    padding: 20,
    borderRadius: 14,
    backgroundColor: "#0D0D0D",
    borderWidth: 1,
    borderColor: "#F29D3840",
    alignItems: "center",
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#F29D3812",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#F29D3830",
  },
  icon: {
    fontSize: 30,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#F29D38",
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    color: "#ffffff88",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 16,
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F29D380D",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#F29D3830",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F29D38",
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    color: "#F29D38",
    fontWeight: "500",
  },
});

const docStyles = StyleSheet.create({
  panel: {
    marginTop: 20,
    borderRadius: 14,
    borderWidth: 0.5,
    borderColor: "#F29D3840",
    borderLeftWidth: 3,
    borderLeftColor: "#F29D38",
    backgroundColor: "#0D0D0D",
    overflow: "hidden",
  },
  banner: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: "#1a1a1a",
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 5,
  },
  pulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F29D38",
  },
  bannerLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#F29D38",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  bannerMsg: {
    fontSize: 13,
    color: "#ffffff88",
    lineHeight: 20,
    paddingLeft: 16,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "500",
    color: "#ffffff33",
    textTransform: "uppercase",
    letterSpacing: 0.7,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 0.5,
    borderTopColor: "#161616",
    gap: 10,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#F29D3812",
    borderWidth: 0.5,
    borderColor: "#F29D3830",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  iconLetter: {
    fontSize: 13,
    fontWeight: "500",
    color: "#F29D38",
  },
  docInfo: {
    flex: 1,
    minWidth: 0,
  },
  docName: {
    fontSize: 13,
    fontWeight: "500",
    color: "#FFFFFF",
    marginBottom: 1,
  },
  docNote: {
    fontSize: 11,
    color: "#F29D3899",
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: "#F29D3855",
    backgroundColor: "#F29D380D",
    flexShrink: 0,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "500",
    color: "#F29D38",
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 0.5,
    borderTopColor: "#161616",
  },
  ctaText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#ffffff88",
  },
  ctaArrow: {
    fontSize: 15,
    color: "#F29D38",
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
    paddingHorizontal: 10,
  },
  centerContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  txt: {
    color: "#FFFFFFBA",
    fontSize: 16,
  },
  errorText: {
    fontSize: 14,
    color: "red",
    marginTop: 5,
    marginLeft: 5,
  },
  headerContainer: {
    paddingVertical: 20,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#333",
    marginBottom: 10,
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1A1A1A",
    justifyContent: "center",
    alignItems: "center",
  },
  backText: {
    color: "#F29D38",
    fontSize: 22,
    fontWeight: "bold",
  },
  errorCard: {
    backgroundColor: "#1A1A1A",
    marginTop: 20,
    padding: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#F29D38",
  },
  errorCardTitle: {
    color: "#F29D38",
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 5,
  },
  errorCardMsg: {
    color: "#A0A0A0",
    fontSize: 13,
    marginBottom: 15,
  },
  errorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  errorDocName: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "500",
    textTransform: "capitalize",
  },
  fixBtn: {
    backgroundColor: "#F29D38",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  fixBtnText: {
    color: "#000",
    fontSize: 12,
    fontWeight: "bold",
  },
});
