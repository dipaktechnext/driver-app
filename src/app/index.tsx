import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

// ---------- Responsive imports ----------
import { moderateScale, responsiveFont } from "@/utils/responsive";

export default function Index() {
  const [isReady, setIsReady] = useState(false);
  const { setUser } = useUserStore();

  useEffect(() => {
    prepareApp();
  }, []);

  const prepareApp = async () => {
    try {
      // Check authentication with minimum 2 seconds delay
      const [authStatus] = await Promise.all([
        checkAuthentication(),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);

      setIsReady(true);

      if (authStatus) {
        router.replace("/(tabs)/home");
      } else {
        router.replace("/(auth)/login");
      }
    } catch (error) {
      console.error("❌ App preparation error:", error);
      setIsReady(true);
      router.replace("/(auth)/login");
    }
  };

  const checkAuthentication = async (): Promise<boolean> => {
    try {
      const token = await AsyncStorage.getItem("access_token");
      console.log("🔍 Token check:", token ? "✅ Present" : "❌ Missing");

      if (!token) return false;

      // 1. Validate token from backend
      const response = await apiClient.get("user", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data && response.data.success) {
        const responseData = response.data.data;
        const user = responseData?.user || responseData;

        console.log("This is user detail", user);

        if (user) {
          setUser({
            userName: user.name,
            userEmail: user.email,
            userPhone: user.phone,
            userProfilePic: user.profile_photo,
            userToken: responseData?.access_token || token,
            userId: user.id,
          });
          return true;
        }
      }

      return false;
    } catch (error: any) {
      console.log("❌ Auth Validation Error Details:", error?.message);

      // Sirf tabhi storage se udao jab token sach me expire/invalid ho (401 ya 403)
      if (error.response?.status === 401 || error.response?.status === 403) {
        await AsyncStorage.removeItem("access_token");
        await AsyncStorage.removeItem("user_info");
        console.log("🔴 Token expired/invalid - Removed from storage");
        return false;
      }

      return false;
    }
  };

  return (
    <LinearGradient
      colors={["#0a0a0a", "#1a1a1a", "#0a0a0a"]}
      style={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Text style={styles.brandName}>BLACK LINE</Text>
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <View style={styles.dividerDot}>
              <View style={styles.dividerDotInner} />
            </View>
            <View style={styles.dividerLine} />
          </View>
          <Text style={styles.subtitle}>First Class Chauffeured </Text>
        </View>
        <View style={styles.loaderSection}>
          <ActivityIndicator size="small" color="#F29D38" />
          <Text style={styles.loadingText}></Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: moderateScale(30),
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: moderateScale(40),
  },
  brandName: {
    fontSize: responsiveFont(42),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  subtitle: {
    fontSize: responsiveFont(14),
    color: "#999999",
    marginTop: moderateScale(4),
    textTransform: "uppercase",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: moderateScale(15),
    gap: moderateScale(10),
  },
  dividerLine: {
    width: moderateScale(30),
    height: moderateScale(1),
    backgroundColor: "#F29D38",
    opacity: 0.6,
  },
  dividerDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: "rgba(242, 157, 56, 0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  dividerDotInner: {
    width: moderateScale(4),
    height: moderateScale(4),
    borderRadius: moderateScale(2),
    backgroundColor: "#F29D38",
  },
  loaderSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(12),
    marginTop: moderateScale(10),
  },
  loadingText: {
    color: "#888888",
    fontSize: responsiveFont(13),
    letterSpacing: 1,
  },
});
