import CustomButton from "@/component/customButton";
import CustomHeader from "@/component/customHeader";
import MenuItem from "@/component/menuItem";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { deleteFCMToken } from "@/services/NotificationService"; // ✅ Same import
import { useSignupStore } from "@/store/signupStore";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const Index = () => {
  const [isLoading, setIsLoading] = useState(false);

  const { clearUser, getUser } = useUserStore();
  const { resetSignupData } = useSignupStore();
  const user = getUser();

  const handleLogout = async () => {
    try {
      setIsLoading(true);
      const token = await AsyncStorage.getItem("access_token");

      // ✅ Logout API call
      const response = await apiClient.post(
        "logout",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.data.success) {
        // ✅ Token delete karo
        await deleteFCMToken();
        console.log("✅ FCM token deleted on logout");

        clearUser();
        resetSignupData();
        await AsyncStorage.removeItem("access_token");
        await AsyncStorage.removeItem("user_info");

        ToastAndroid.show("Logout Successfully", ToastAndroid.SHORT);
        router.replace("/(auth)/login");
      }
    } catch (error: any) {
      console.log("Logout Error:", error);
      Alert.alert(
        "Something Went Wrong",
        error?.response?.data?.message || "Please try again",
      );

      // ✅ Error mein bhi token delete karo
      await deleteFCMToken();
      clearUser();
      resetSignupData();
      await AsyncStorage.removeItem("access_token");
      await AsyncStorage.removeItem("user_info");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    console.log(
      user.userId,
      user.userName,
      user.userProfilePic,
      user.userEmail,
      user.userPhone,
      user.userProfilePic,
      user.userToken,
    );
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Menu" backBtn={false} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.userCard}>
          <Image
            source={{
              uri: `https://cdp.xka.mybluehost.me/cabbooking-backend/storage/app/public/${user.userProfilePic}`,
            }}
            style={styles.avatar}
            resizeMode="cover"
          />
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user.userName || "Guest User"}</Text>
            <Text style={styles.userEmail}>
              {user.userEmail || "No Email Provided"}
            </Text>
            {user.userPhone && (
              <Text style={styles.userPhone}>{user.userPhone}</Text>
            )}
          </View>
        </View>

        <View style={styles.menuSection}>
          <MenuItem
            title="Trip Action"
            onPress={() => router.push("/tripAction")}
          />
          <MenuItem
            title="Document"
            onPress={() => router.push("/(tabs)/menu/document")}
          />
          <MenuItem
            title="Add Bank Account"
            onPress={() => router.push("/bankAccount")}
          />
          <MenuItem
            title="Transaction History"
            onPress={() => router.push("/transactionHistory")}
          />
          <MenuItem
            title="Instruction"
            onPress={() => router.push("/(tabs)/menu/instruction")}
          />
          <MenuItem
            title="Terms & Conditions"
            onPress={() => router.push("/(tabs)/menu/termsCondition")}
          />
          <MenuItem
            title="Settings"
            onPress={() => router.push("/(tabs)/menu/settings")}
          />
          <MenuItem
            title="History"
            onPress={() => router.push("/(tabs)/menu/history")}
          />
        </View>

        <View style={styles.logoutContainer}>
          {isLoading ? (
            <ActivityIndicator
              color={colors.primary || "#FFCC00"}
              size={"large"}
            />
          ) : (
            <CustomButton
              btnType="bordered"
              title="Log Out"
              onPress={handleLogout}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Index;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scrollContent: {
    paddingBottom: moderateScale(100),
    paddingHorizontal: moderateScale(16),
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    padding: moderateScale(10),
    borderRadius: moderateScale(16),
    marginTop: moderateScale(5),
    marginBottom: moderateScale(10),
    borderWidth: 2,
    borderColor: "#222222",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  avatar: {
    height: moderateScale(65),
    width: moderateScale(65),
    borderRadius: moderateScale(32.5),
    borderWidth: 2,
    borderColor: colors.primary || "#FFCC00",
    backgroundColor: "#222",
  },
  userInfo: {
    flex: 1,
    marginLeft: moderateScale(16),
    justifyContent: "center",
  },
  userName: {
    color: "#FFFFFF",
    fontSize: responsiveFont(18),
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: moderateScale(2),
  },
  userEmail: {
    color: "#B3B3B3",
    fontSize: responsiveFont(13),
    fontWeight: "400",
    marginBottom: moderateScale(2),
  },
  userPhone: {
    color: "#8E8E93",
    fontSize: responsiveFont(12),
    fontWeight: "400",
  },
  menuSection: {
    gap: moderateScale(12),
  },
  logoutContainer: {
    marginTop: moderateScale(10),
  },
});
