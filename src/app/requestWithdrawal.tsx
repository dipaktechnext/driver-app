import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ---------- Responsive imports ----------
import { moderateScale, responsiveFont } from "@/utils/responsive";

const { width, height } = Dimensions.get("window");
const isSmallDevice = width < 375;
const isTablet = width > 768;

const RequestWithdrawal = () => {
  const { getUser } = useUserStore();
  const user = getUser();

  // States
  const [bankAccounts, setBankAccounts] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState(null);
  const [amount, setAmount] = useState("");
  const [profileUri, setProfileUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [driverBalance, setDriverBalance] = useState(0);
  const [errors, setErrors] = useState({});

  // Helper function to get auth header
  const getAuthHeader = () => ({
    Authorization: `Bearer ${user?.userToken}`,
  });

  // Fetch bank accounts on load
  useEffect(() => {
    if (user?.userToken) {
      fetchBankAccounts();
      fetchBalance();
    }
  }, [user?.userToken]);

  const fetchBankAccounts = async () => {
    try {
      setLoading(true);
      const response = await apiClient.post(
        "driver-bank-account-list",
        {},
        { headers: getAuthHeader() },
      );

      if (response.data?.data) {
        setBankAccounts(response.data.data);
        if (response.data.data.length > 0) {
          setSelectedBankId(response.data.data[0].id);
        }
      }
    } catch (error) {
      Alert.alert(
        "Error",
        error?.response?.data?.message || "Failed to fetch bank accounts",
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchBalance = async () => {
    try {
      const res = await apiClient.post(
        "driver-wallet-balance",
        {},
        { headers: getAuthHeader() },
      );
      setDriverBalance(parseFloat(res.data.balance) || 0);
    } catch (e) {
      console.error("Balance error:", e);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    Promise.all([fetchBankAccounts(), fetchBalance()]).finally(() =>
      setRefreshing(false),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchBankAccounts();
      fetchBalance();
    }, []),
  );

  const openCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();

    if (status !== "granted") {
      Alert.alert(
        "Permission Required",
        "Camera permission is needed to take a selfie. Please enable it in settings.",
        [
          { text: "OK", style: "default" },
          { text: "Settings", onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        setProfileUri(result.assets[0].uri);
        if (errors.profile) {
          setErrors({ ...errors, profile: null });
        }
      }
    } catch (error) {
      Alert.alert("Error", "Failed to open camera");
    }
  };

  const handleAmountChange = (text) => {
    setAmount(text);

    if (errors.amount) {
      setErrors({ ...errors, amount: null });
    }

    const enteredAmount = parseFloat(text);
    if (text && !isNaN(enteredAmount) && enteredAmount > driverBalance) {
      setErrors({
        ...errors,
        amount: `Amount cannot exceed your balance of $${driverBalance.toFixed(2)}`,
      });
    }
  };
   
  // 🔥 MAIN FIXED FUNCTION
  const requestForWithdrawal = async () => {
    setErrors({});

    const newErrors = {};
    const enteredAmount = parseFloat(amount);

    if (!amount || enteredAmount <= 0) {
      newErrors.amount = "Please enter a valid amount";
    } else if (enteredAmount > driverBalance) {
      newErrors.amount = `Insufficient balance! Your available balance is $${driverBalance.toFixed(2)}`;
    }

    if (!selectedBankId) {
      newErrors.bank = "Please select a bank account";
    }
    if (!profileUri) {
      newErrors.profile = "Please take a selfie";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setSubmitting(true);

      // 📦 Create FormData
      const formData = new FormData();

      // ✅ FIXED: Backend expects "bank_account_id" not "id"
      formData.append("bank_account_id", selectedBankId);
      formData.append("amount", amount);

      // 🖼️ Handle image - Support both PNG and JPEG
      const filename = profileUri.split("/").pop();
      const extension = filename.split(".").pop().toLowerCase();

      // Set correct MIME type
      let mimeType = "image/jpeg";
      if (extension === "png") {
        mimeType = "image/png";
      } else if (extension === "jpg" || extension === "jpeg") {
        mimeType = "image/jpeg";
      } else if (extension === "gif") {
        mimeType = "image/gif";
      }

      // ✅ FIXED: Backend expects "photo" not "profile"
      formData.append("photo", {
        uri:
          Platform.OS === "ios"
            ? profileUri.replace("file://", "")
            : profileUri,
        name: filename,
        type: mimeType,
      });

      // Debugging - Check FormData
      console.log("📸 Uploading image:", {
        filename,
        mimeType,
        uri: profileUri,
      });

      // Log FormData contents
      for (let pair of formData._parts) {
        console.log("FormData:", pair[0], pair[1]);
      }

      // 🚀 API Call with FormData
      const response = await apiClient.post("withdrawal-request", formData, {
        headers: {
          ...getAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      console.log("✅ Withdrawal Response:", response.data);

      // Check response status
      if (!response.data?.status) {
        throw new Error(response.data?.message || "Withdrawal request failed");
      }

      Alert.alert("Success", "Withdrawal request submitted successfully!", [
        {
          text: "OK",
          onPress: () => {
            setAmount("");
            setProfileUri(null);
            setSelectedBankId(
              bankAccounts.length > 0 ? bankAccounts[0].id : null,
            );
            fetchBalance();
          },
        },
      ]);
    } catch (error) {
      console.error("❌ Withdrawal Error:", error);

      // Better error handling
      let errorMessage = "Something went wrong";
      if (error?.response?.data?.errors) {
        const backendErrors = error.response.data.errors;
        const firstError = Object.values(backendErrors)[0];
        errorMessage = Array.isArray(firstError) ? firstError[0] : firstError;
      } else if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      Alert.alert("Request Failed", errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const formatAccountNumber = (number) => {
    if (!number) return "";
    const lastFour = number.slice(-4);
    return `****${lastFour}`;
  };

  const isBankSelected = (bankId) => selectedBankId === bankId;

  // Responsive sizes
  const getBalanceFontSize = () => {
    if (isTablet) return moderateScale(44);
    if (isSmallDevice) return moderateScale(28);
    return moderateScale(36);
  };

  const getSelfieSize = () => {
    if (isTablet) return moderateScale(150);
    if (isSmallDevice) return moderateScale(100);
    return moderateScale(130);
  };

  const getPaddingHorizontal = () => {
    if (isTablet) return moderateScale(40);
    if (isSmallDevice) return moderateScale(12);
    return moderateScale(20);
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Withdraw Request" backBtn={true} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor="#1A1A1A"
            />
          }
        >
          <View
            style={[
              styles.topSection,
              { paddingHorizontal: getPaddingHorizontal() },
            ]}
          >
            {/* Balance Display */}
            <View style={styles.balanceCard}>
              <View style={styles.balanceHeader}>
                <View style={styles.balanceIconContainer}>
                  <Ionicons
                    name="wallet"
                    size={isSmallDevice ? moderateScale(18) : moderateScale(22)}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.balanceLabel}>Available Balance</Text>
              </View>
              <View style={styles.balanceAmountContainer}>
                <Text
                  style={[
                    styles.currencySymbolLarge,
                    {
                      fontSize: isSmallDevice
                        ? moderateScale(22)
                        : moderateScale(28),
                    },
                  ]}
                >
                  $
                </Text>
                <Text
                  style={[
                    styles.balanceAmount,
                    { fontSize: getBalanceFontSize() },
                  ]}
                >
                  {driverBalance.toFixed(2)}
                </Text>
              </View>
              <View style={styles.balanceFooter}>
                <View style={styles.balanceDot} />
                <Text style={styles.balanceStatus}>Ready for withdrawal</Text>
              </View>
            </View>

            {/* Amount Input */}
            <View style={styles.amountContainer}>
              <Text style={styles.sectionTitle}>Withdrawal Amount</Text>
              <View style={styles.amountInputWrapper}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                  style={[
                    styles.amountInput,
                    errors.amount && styles.inputError,
                    {
                      fontSize: isSmallDevice
                        ? responsiveFont(20)
                        : responsiveFont(24),
                    },
                  ]}
                  placeholder="0.00"
                  placeholderTextColor="#666"
                  value={amount}
                  onChangeText={handleAmountChange}
                  keyboardType="numeric"
                  editable={!submitting}
                />
              </View>
              {errors.amount && (
                <Text style={styles.errorText}>{errors.amount}</Text>
              )}
              {amount && !errors.amount && parseFloat(amount) > 0 && (
                <View style={styles.hintContainer}>
                  <Ionicons
                    name="information-circle"
                    size={moderateScale(16)}
                    color="#666"
                  />
                  <Text style={styles.hintText}>
                    Available: ${driverBalance.toFixed(2)}
                  </Text>
                </View>
              )}
            </View>

            {/* Selfie Section */}
            <View style={styles.selfieContainer}>
              <Text style={styles.sectionTitle}>Take Selfie</Text>
              <TouchableOpacity
                style={[
                  styles.selfieCircle,
                  {
                    width: getSelfieSize(),
                    height: getSelfieSize(),
                    borderRadius: getSelfieSize() / 2,
                  },
                ]}
                onPress={openCamera}
                disabled={submitting}
              >
                {profileUri ? (
                  <Image
                    source={{ uri: profileUri }}
                    style={styles.selfieImage}
                  />
                ) : (
                  <>
                    <View
                      style={[
                        styles.cameraIconBg,
                        {
                          width: isSmallDevice
                            ? moderateScale(40)
                            : moderateScale(50),
                          height: isSmallDevice
                            ? moderateScale(40)
                            : moderateScale(50),
                          borderRadius: isSmallDevice
                            ? moderateScale(20)
                            : moderateScale(25),
                        },
                      ]}
                    >
                      <Ionicons
                        name="camera"
                        size={
                          isSmallDevice ? moderateScale(28) : moderateScale(36)
                        }
                        color={colors.primary}
                      />
                    </View>
                    <Text style={styles.selfieText}>Tap to capture</Text>
                  </>
                )}
              </TouchableOpacity>
              {errors.profile && (
                <Text style={styles.errorText}>{errors.profile}</Text>
              )}
            </View>
          </View>

          {/* Bank Accounts List */}
          <View
            style={[
              styles.listContainer,
              { paddingHorizontal: getPaddingHorizontal() },
            ]}
          >
            <View style={styles.listHeader}>
              <View style={styles.listHeaderLeft}>
                <Text style={styles.sectionTitle}>
                  Bank Accounts ({bankAccounts.length})
                </Text>
              </View>
            </View>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>Loading accounts...</Text>
              </View>
            ) : bankAccounts.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons
                  name="business"
                  size={moderateScale(60)}
                  color="#444"
                />
                <Text style={styles.emptyText}>No bank accounts found</Text>
                <Text style={styles.emptySubText}>
                  Please add a bank account first
                </Text>
              </View>
            ) : (
              bankAccounts.map((account) => (
                <TouchableOpacity
                  key={account.id}
                  style={[
                    styles.accountCard,
                    isBankSelected(account.id) && styles.selectedAccountCard,
                  ]}
                  onPress={() => setSelectedBankId(account.id)}
                  disabled={submitting}
                >
                  <View style={styles.accountHeader}>
                    <View style={styles.bankIconContainer}>
                      <Ionicons
                        name="business"
                        size={
                          isSmallDevice ? moderateScale(18) : moderateScale(22)
                        }
                        color={
                          isBankSelected(account.id) ? colors.primary : "#666"
                        }
                      />
                    </View>
                    <View style={styles.accountInfo}>
                      <Text
                        style={[
                          styles.accountHolderName,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(14)
                              : responsiveFont(16),
                          },
                        ]}
                      >
                        {account.account_holder_name}
                      </Text>
                      <Text
                        style={[
                          styles.accountBankName,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(12)
                              : responsiveFont(14),
                          },
                        ]}
                      >
                        {account.bank_name}
                      </Text>
                    </View>
                    {isBankSelected(account.id) && (
                      <View style={styles.selectedBadge}>
                        <Ionicons
                          name="checkmark-circle"
                          size={
                            isSmallDevice
                              ? moderateScale(20)
                              : moderateScale(24)
                          }
                          color={colors.primary}
                        />
                      </View>
                    )}
                  </View>

                  <View style={styles.accountDetails}>
                    <View style={styles.detailRow}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(11)
                              : responsiveFont(13),
                          },
                        ]}
                      >
                        Account Number
                      </Text>
                      <Text
                        style={[
                          styles.detailValue,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(11)
                              : responsiveFont(13),
                          },
                        ]}
                      >
                        {formatAccountNumber(account.account_number)}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(11)
                              : responsiveFont(13),
                          },
                        ]}
                      >
                        Routing Number
                      </Text>
                      <Text
                        style={[
                          styles.detailValue,
                          {
                            fontSize: isSmallDevice
                              ? responsiveFont(11)
                              : responsiveFont(13),
                          },
                        ]}
                      >
                        {account.routing_number}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}

            {errors.bank && <Text style={styles.errorText}>{errors.bank}</Text>}

            {/* Submit Button */}
            <TouchableOpacity
              style={[
                styles.submitButton,
                (submitting ||
                  !bankAccounts.length ||
                  !selectedBankId ||
                  !amount ||
                  parseFloat(amount) > driverBalance) &&
                  styles.submitButtonDisabled,
              ]}
              onPress={requestForWithdrawal}
              disabled={
                submitting ||
                !bankAccounts.length ||
                !selectedBankId ||
                !amount ||
                parseFloat(amount) > driverBalance
              }
            >
              {submitting ? (
                <ActivityIndicator color="#000" />
              ) : (
                <>
                  <Ionicons name="send" size={moderateScale(20)} color="#000" />
                  <Text style={styles.submitButtonText}>
                    Submit Withdrawal Request
                  </Text>
                </>
              )}
            </TouchableOpacity>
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
  topSection: {
    paddingTop: moderateScale(10),
    paddingBottom: moderateScale(10),
  },
  balanceCard: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(16),
    padding: moderateScale(10),
    marginBottom: moderateScale(20),
    borderWidth: 1,
    borderColor: "#2A2A2A",
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: moderateScale(4) },
    shadowOpacity: 0.1,
    shadowRadius: moderateScale(8),
    elevation: 5,
  },
  balanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  balanceIconContainer: {
    width: moderateScale(36),
    height: moderateScale(36),
    borderRadius: moderateScale(18),
    backgroundColor: "rgba(242, 157, 56, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: moderateScale(10),
  },
  balanceLabel: {
    fontSize: responsiveFont(14),
    color: "#999",
    fontWeight: "500",
  },
  balanceAmountContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: moderateScale(12),
  },
  currencySymbolLarge: {
    fontWeight: "700",
    color: colors.primary,
    marginRight: moderateScale(4),
  },
  balanceAmount: {
    fontWeight: "700",
    color: "#FFFFFF",
  },
  balanceFooter: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
    paddingTop: moderateScale(12),
  },
  balanceDot: {
    width: moderateScale(6),
    height: moderateScale(6),
    borderRadius: moderateScale(3),
    backgroundColor: "#4CAF50",
    marginRight: moderateScale(8),
  },
  balanceStatus: {
    fontSize: responsiveFont(12),
    color: "#666",
  },
  sectionTitle: {
    fontSize: responsiveFont(16),
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: moderateScale(12),
  },
  amountContainer: {
    marginBottom: moderateScale(10),
  },
  amountInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    paddingHorizontal: moderateScale(10),
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  amountInput: {
    flex: 1,
    color: "#FFFFFF",
    fontWeight: "600",
    paddingVertical: moderateScale(10),
    paddingHorizontal: 0,
  },
  inputError: {
    borderColor: "#FF3B30",
  },
  currencySymbol: {
    fontSize: responsiveFont(20),
    fontWeight: "600",
    color: "#666",
    marginRight: moderateScale(8),
  },
  hintContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(6),
    marginLeft: moderateScale(4),
  },
  hintText: {
    color: "#666",
    fontSize: responsiveFont(12),
    marginLeft: moderateScale(4),
  },
  selfieContainer: {
    alignItems: "center",
    marginBottom: moderateScale(10),
  },
  selfieCircle: {
    backgroundColor: "#1A1A1A",
    borderWidth: 2,
    borderColor: "#2A2A2A",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  selfieImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  cameraIconBg: {
    backgroundColor: "rgba(242, 157, 56, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: moderateScale(6),
  },
  selfieText: {
    color: "#666",
    fontSize: responsiveFont(12),
  },
  listContainer: {
    paddingBottom: moderateScale(30),
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(16),
  },
  listHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  accountCard: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    marginBottom: moderateScale(12),
    borderWidth: 2,
    borderColor: "#2A2A2A",
  },
  selectedAccountCard: {
    borderColor: colors.primary,
    backgroundColor: "rgba(242, 157, 56, 0.05)",
  },
  accountHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  bankIconContainer: {
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(22),
    backgroundColor: "rgba(242, 157, 56, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: moderateScale(12),
  },
  accountInfo: {
    flex: 1,
  },
  accountHolderName: {
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: moderateScale(2),
  },
  accountBankName: {
    color: "#999",
  },
  selectedBadge: {
    marginLeft: moderateScale(8),
  },
  accountDetails: {
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
    paddingTop: moderateScale(12),
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: moderateScale(3),
  },
  detailLabel: {
    color: "#666",
  },
  detailValue: {
    color: "#FFFFFF",
    fontWeight: "500",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: moderateScale(40),
  },
  emptyText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "500",
    marginTop: moderateScale(12),
  },
  emptySubText: {
    color: "#666",
    fontSize: responsiveFont(14),
    marginTop: moderateScale(4),
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: moderateScale(40),
  },
  loadingText: {
    color: "#666",
    fontSize: responsiveFont(14),
    marginTop: moderateScale(12),
  },
  submitButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderRadius: moderateScale(12),
    paddingVertical: moderateScale(16),
    marginTop: moderateScale(20),
    gap: moderateScale(10),
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#000",
    fontSize: responsiveFont(16),
    fontWeight: "600",
  },
  errorText: {
    color: "#FF3B30",
    fontSize: responsiveFont(13),
    marginTop: moderateScale(4),
    marginLeft: moderateScale(4),
  },
});

export default RequestWithdrawal;
