import CustomHeader from "@/component/customHeader";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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

const BankAccount = () => {
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountDetails, setBankAccountDetails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState({});
  const { getUser } = useUserStore();
  const user = getUser();

  const addBankAccount = async () => {
    setErrors({});
    setSubmitting(true);
    try {
      const response = await apiClient.post(
        "driver-bank-account-add",
        {
          bank_name: bankName,
          account_number: accountNumber,
          routing_number: routingNumber,
          account_holder_name: bankAccountHolderName,
        },
        {
          headers: {
            Authorization: `Bearer ${user.userToken}`,
          },
        },
      );
      if (response.data) {
        Alert.alert("Success", "Bank account added successfully!");
        setBankAccountHolderName("");
        setRoutingNumber("");
        setAccountNumber("");
        setBankName("");
        setErrors({});
        userBankAccountDetail();
      }
    } catch (error) {
      if (error?.response?.data?.errors) {
        setErrors(error.response.data.errors);
      } else {
        Alert.alert(
          "Something Went Wrong",
          error?.response?.data?.message ||
            error.message ||
            "Failed to add bank account",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const userBankAccountDetail = async () => {
    try {
      const response = await apiClient.post(
        "driver-bank-account-list",
        {},
        {
          headers: {
            Authorization: `Bearer ${user.userToken}`,
          },
        },
      );
      setBankAccountDetails(response.data.data || []);
    } catch (error) {
      Alert.alert(
        "Something Went Wrong",
        error?.response?.data?.message ||
          error.message ||
          "Failed to fetch bank accounts",
      );
    }
  };

  // Pull to refresh handler
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    userBankAccountDetail().finally(() => setRefreshing(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      userBankAccountDetail();
    }, []),
  );

  const formatAccountNumber = (number) => {
    if (!number) return "";
    const lastFour = number.slice(-4);
    return `****${lastFour}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Add Bank Account" backBtn={true} />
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
              tintColor="#F29D38" // iOS
              colors={["#F29D38"]} // Android
              progressBackgroundColor="#1A1A1A"
            />
          }
        >
          {/* Add Bank Account Form */}
          <View style={styles.formContainer}>
            <Text style={styles.sectionTitle}>Add New Account</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Account Holder Name</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.account_holder_name && styles.inputError,
                ]}
                placeholder="Enter account holder name"
                placeholderTextColor="#666"
                value={bankAccountHolderName}
                onChangeText={setBankAccountHolderName}
              />
              {errors.account_holder_name && (
                <Text style={styles.errorText}>
                  {errors.account_holder_name[0]}
                </Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Bank Name</Text>
              <TextInput
                style={[styles.input, errors.bank_name && styles.inputError]}
                placeholder="Enter bank name"
                placeholderTextColor="#666"
                value={bankName}
                onChangeText={setBankName}
              />
              {errors.bank_name && (
                <Text style={styles.errorText}>{errors.bank_name[0]}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Account Number</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.account_number && styles.inputError,
                ]}
                placeholder="Enter account number"
                placeholderTextColor="#666"
                value={accountNumber}
                onChangeText={setAccountNumber}
                secureTextEntry
              />
              {errors.account_number && (
                <Text style={styles.errorText}>{errors.account_number[0]}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Routing Number</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.routing_number && styles.inputError,
                ]}
                placeholder="Enter routing number"
                placeholderTextColor="#666"
                value={routingNumber}
                onChangeText={setRoutingNumber}
              />
              {errors.routing_number && (
                <Text style={styles.errorText}>{errors.routing_number[0]}</Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.addButton, submitting && styles.addButtonDisabled]}
              onPress={addBankAccount}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.addButtonText}>Add Bank Account</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Existing Bank Accounts List */}
          <View style={styles.listContainer}>
            <Text style={styles.sectionTitle}>
              Saved Bank Accounts ({bankAccountDetails.length})
            </Text>

            {bankAccountDetails.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons
                  name="bank-outline"
                  size={responsiveFont(60)}
                  color="#444"
                />
                <Text style={styles.emptyText}>No bank accounts added yet</Text>
                <Text style={styles.emptySubText}>
                  Add your first bank account above
                </Text>
              </View>
            ) : (
              bankAccountDetails.map((account) => (
                <View key={account.id} style={styles.accountCard}>
                  <View style={styles.accountHeader}>
                    <View style={styles.bankIconContainer}>
                      <Ionicons
                        name="business-outline"
                        size={responsiveFont(24)}
                        color="#F29D38"
                      />
                    </View>
                    <View style={styles.accountInfo}>
                      <Text style={styles.accountHolderName}>
                        {account.account_holder_name}
                      </Text>
                      <Text style={styles.accountBankName}>
                        {account.bank_name}
                      </Text>
                    </View>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>
                        {account.status || "Active"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.accountDetails}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Account Number</Text>
                      <Text style={styles.detailValue}>
                        {formatAccountNumber(account.account_number)}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Routing Number</Text>
                      <Text style={styles.detailValue}>
                        {account.routing_number}
                      </Text>
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Added On</Text>
                      <Text style={styles.detailValue}>
                        {new Date(account.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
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
  formContainer: {
    paddingHorizontal: moderateScale(20),
    paddingTop: moderateScale(20),
    paddingBottom: moderateScale(10),
  },
  sectionTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: moderateScale(20),
  },
  inputContainer: {
    marginBottom: moderateScale(16),
  },
  label: {
    fontSize: responsiveFont(14),
    color: "#999",
    marginBottom: moderateScale(6),
    fontWeight: "500",
  },
  input: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(14),
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  inputError: {
    borderColor: "#FF3B30",
    borderWidth: 1,
  },
  errorText: {
    color: "#FF3B30",
    fontSize: responsiveFont(13),
    marginTop: moderateScale(4),
    marginLeft: moderateScale(4),
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: moderateScale(12),
    paddingVertical: moderateScale(16),
    alignItems: "center",
    marginTop: moderateScale(8),
    marginBottom: moderateScale(10),
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: "#0000",
    fontSize: responsiveFont(16),
    fontWeight: "600",
  },
  listContainer: {
    paddingHorizontal: moderateScale(20),
    paddingTop: moderateScale(10),
    paddingBottom: moderateScale(30),
  },
  accountCard: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    marginBottom: moderateScale(12),
    borderWidth: 1,
    borderColor: "#2A2A2A",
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
    backgroundColor: "#2A2A2A",
    justifyContent: "center",
    alignItems: "center",
    marginRight: moderateScale(12),
  },
  accountInfo: {
    flex: 1,
  },
  accountHolderName: {
    fontSize: responsiveFont(16),
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: moderateScale(2),
  },
  accountBankName: {
    fontSize: responsiveFont(14),
    color: "#999",
  },
  statusBadge: {
    backgroundColor: "#1A3A1A",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    color: "#4CAF50",
    fontSize: responsiveFont(12),
    fontWeight: "500",
    textTransform: "capitalize",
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
    paddingVertical: moderateScale(4),
  },
  detailLabel: {
    fontSize: responsiveFont(13),
    color: "#666",
  },
  detailValue: {
    fontSize: responsiveFont(13),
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
});

export default BankAccount;
