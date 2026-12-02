import CustomHeader from "@/component/customHeader";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

const PRIMARY = "#F29D38";
const PRIMARY_DARK = "#D4882F";
const SURFACE = "#1C1C1E";
const SURFACE_LIGHT = "#2C2C2E";
const BORDER = "rgba(255,255,255,0.08)";
const TEXT = "#FFFFFF";
const TEXT_SUB = "#AEAEB2";
const TEXT_MUTE = "#636366";
const GREEN = "#34C759";
const RED = "#FF3B30";
const ORANGE = "#FF9500";
const BLUE = "#007AFF";

// ✅ Bottom Navigation Height - Apni height ke hisaab se adjust karo
const BOTTOM_NAV_HEIGHT = 80;

const formatDate = (dateString) => {
  if (!dateString) return "";
  const d = new Date(dateString);
  const now = new Date();
  const diff = now - d;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return d.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (dateString) => {
  if (!dateString) return "";
  const d = new Date(dateString);
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getStatusConfig = (status) => {
  switch (status?.toLowerCase()) {
    case "pending":
      return {
        label: "Pending",
        color: ORANGE,
        bg: "rgba(255,149,0,0.15)",
        icon: "time-outline",
      };
    case "approved":
    case "completed":
      return {
        label: "Approved",
        color: GREEN,
        bg: "rgba(52,199,89,0.15)",
        icon: "checkmark-circle-outline",
      };
    case "rejected":
    case "failed":
      return {
        label: "Rejected",
        color: RED,
        bg: "rgba(255,59,48,0.15)",
        icon: "close-circle-outline",
      };
    default:
      return {
        label: status ?? "—",
        color: TEXT_MUTE,
        bg: "rgba(99,99,102,0.15)",
        icon: "ellipse-outline",
      };
  }
};

// ✅ Withdrawal Transaction Row
const WithdrawalRow = ({ data, index }) => {
  const { amount, status, created_at, note, bank_id, reason } = data;
  const st = getStatusConfig(status);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      delay: index * 50,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim, index]);

  const bankAccountId =
    note?.match(/bank account ID: (\d+)/)?.[1] || bank_id || "N/A";

  const isRejected = status?.toLowerCase() === "rejected";

  return (
    <Animated.View style={[styles.txnRow, { opacity: fadeAnim }]}>
      <View
        style={[styles.iconWrap, { backgroundColor: "rgba(242,157,56,0.12)" }]}
      >
        <Ionicons
          name="wallet-outline"
          size={responsiveFont(22)}
          color={PRIMARY}
        />
      </View>

      <View style={styles.contentWrap}>
        <View style={styles.row1}>
          <Text style={styles.titleText}>Withdrawal</Text>
          <View style={[styles.statusWrap, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusLabel, { color: st.color }]}>
              {st.label}
            </Text>
          </View>
        </View>
        <Text style={styles.subText}>Bank Account: #{bankAccountId}</Text>
        <View style={styles.dateRow}>
          <Ionicons name="calendar-outline" size={12} color={TEXT_MUTE} />
          <Text style={styles.dateText}>{formatDate(created_at)}</Text>
          <Text style={styles.timeText}>{formatTime(created_at)}</Text>
        </View>
        {isRejected && reason && (
          <View style={styles.reasonContainer}>
            <Ionicons name="alert-circle-outline" size={14} color={RED} />
            <Text style={styles.reasonText}>{reason}</Text>
          </View>
        )}
      </View>

      <View style={styles.amountWrap}>
        <Text style={[styles.amountText, { color: RED }]}>-${amount}</Text>
      </View>
    </Animated.View>
  );
};

// ✅ Main Transaction Row
const TransactionRow = ({ data, index }) => {
  const {
    booking_id,
    payment_type,
    amount,
    status,
    created_at,
    booking,
    note,
    reason,
  } = data;

  const fadeAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      delay: index * 50,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim, index]);

  const paymentType = payment_type?.toLowerCase();
  const isWithdrawal = booking_id === null && paymentType === "debit";

  if (isWithdrawal) {
    return <WithdrawalRow data={data} index={index} />;
  }

  const isCredit = paymentType === "credit";
  const isRefund = paymentType === "refund";
  const isDebit = paymentType === "debit";
  const isRejected = status?.toLowerCase() === "rejected";
  const st = getStatusConfig(status);
  const bookingData = booking || {};
  const fromLocation = bookingData.from_location || "N/A";

  let iconName = "car-outline";
  let iconColor = GREEN;
  let iconBg = "rgba(52,199,89,0.12)";
  let amtColor = GREEN;
  let amtText = `+$${amount}`;
  let title = "";
  let subtitle = "";

  if (isRefund) {
    iconName = "refresh-circle-outline";
    iconColor = ORANGE;
    iconBg = "rgba(255,149,0,0.12)";
    amtColor = ORANGE;
    amtText = `+$${amount}`;
    title = "Refund";
    subtitle = note || "Refund processed";
  } else if (isDebit) {
    iconName = "car-outline";
    iconColor = RED;
    iconBg = "rgba(255,59,48,0.1)";
    amtColor = RED;
    amtText = `-$${amount}`;
    title = "Trip Payment";
    subtitle =
      fromLocation.length > 30
        ? fromLocation.substring(0, 30) + "..."
        : fromLocation;
  } else if (isCredit) {
    iconName = "car-outline";
    iconColor = GREEN;
    iconBg = "rgba(52,199,89,0.12)";
    amtColor = GREEN;
    amtText = `+$${amount}`;
    title = "Trip Earning";
    subtitle =
      fromLocation.length > 30
        ? fromLocation.substring(0, 30) + "..."
        : fromLocation;
  }

  return (
    <Animated.View style={[styles.txnRow, { opacity: fadeAnim }]}>
      <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={iconName} size={responsiveFont(22)} color={iconColor} />
      </View>

      <View style={styles.contentWrap}>
        <View style={styles.row1}>
          <Text style={styles.titleText}>{title}</Text>
          <View style={[styles.statusWrap, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusLabel, { color: st.color }]}>
              {st.label}
            </Text>
          </View>
        </View>
        <Text style={styles.subText} numberOfLines={1}>
          {subtitle}
        </Text>
        <View style={styles.dateRow}>
          <Ionicons name="calendar-outline" size={12} color={TEXT_MUTE} />
          <Text style={styles.dateText}>{formatDate(created_at)}</Text>
          <Text style={styles.timeText}>{formatTime(created_at)}</Text>
        </View>
        {isRejected && reason && (
          <View style={styles.reasonContainer}>
            <Ionicons name="alert-circle-outline" size={14} color={RED} />
            <Text style={styles.reasonText}>{reason}</Text>
          </View>
        )}
      </View>

      <View style={styles.amountWrap}>
        <Text style={[styles.amountText, { color: amtColor }]}>{amtText}</Text>
      </View>
    </Animated.View>
  );
};

const TransactionHistory = () => {
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState("all");
  const scrollViewRef = useRef(null);

  const { getUser } = useUserStore();
  const user = getUser();
  const authHeader = { Authorization: `Bearer ${user.userToken}` };

  const fetchTransactions = async () => {
    try {
      const res = await apiClient.post(
        "driver-transactions",
        {},
        { headers: authHeader },
      );
      console.log("Transactions:", res.data.data);
      setTransactions(res.data.data || []);
    } catch (e) {
      Alert.alert(
        "Error",
        e?.response?.data?.message || "Could not load transactions.",
      );
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTransactions();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchTransactions().finally(() => setLoading(false));
    }, []),
  );

  // ✅ Filter transactions
  const filteredTransactions = useMemo(() => {
    if (selectedTab === "all") return transactions;
    if (selectedTab === "earning") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "credit",
      );
    }
    if (selectedTab === "rejected") {
      return transactions.filter(
        (item) => item.status?.toLowerCase() === "rejected",
      );
    }
    if (selectedTab === "refund") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "refund",
      );
    }
    if (selectedTab === "debit") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "debit",
      );
    }
    return transactions;
  }, [transactions, selectedTab]);

  const getTabCount = (type) => {
    if (type === "all") return transactions.length;
    if (type === "earning") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "credit",
      ).length;
    }
    if (type === "rejected") {
      return transactions.filter(
        (item) => item.status?.toLowerCase() === "rejected",
      ).length;
    }
    if (type === "refund") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "refund",
      ).length;
    }
    if (type === "debit") {
      return transactions.filter(
        (item) => item.payment_type?.toLowerCase() === "debit",
      ).length;
    }
    return 0;
  };

  // ✅ Tab Configuration
  const tabs = [
    { label: "All", value: "all", icon: "list-outline" },
    { label: "Earning", value: "earning", icon: "cash-outline" },
    { label: "Refund", value: "refund", icon: "refresh-outline" },
    { label: "Rejected", value: "rejected", icon: "close-circle-outline" },
    { label: "Debit", value: "debit", icon: "remove-circle-outline" },
  ];

  const TabButton = ({ label, value, icon, isActive, onPress, count }) => (
    <TouchableOpacity
      style={[styles.tabButton, isActive && styles.tabButtonActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.tabContent}>
        <Ionicons
          name={icon}
          size={responsiveFont(16)}
          color={isActive ? PRIMARY : TEXT_MUTE}
        />
        <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
          {label}
        </Text>
        {count > 0 && (
          <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
            <Text
              style={[
                styles.tabBadgeText,
                isActive && styles.tabBadgeTextActive,
              ]}
            >
              {count}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderItem = useCallback(
    ({ item, index }) => <TransactionRow data={item} index={index} />,
    [],
  );

  const keyExtractor = useCallback(
    (item, i) => (item.id ? item.id.toString() : String(i)),
    [],
  );

  const ListEmpty = () => (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name="receipt-outline"
          size={responsiveFont(56)}
          color={TEXT_MUTE}
        />
      </View>
      <Text style={styles.emptyTitle}>No transactions yet</Text>
      <Text style={styles.emptySub}>
        {selectedTab === "all"
          ? "Your transaction history will appear here"
          : `No ${selectedTab} transactions found`}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      <CustomHeader title="Transaction History" backBtn={true} />

      {/* ✅ Scrollable Tabs */}
      <View style={styles.tabWrapper}>
        <ScrollView
          ref={scrollViewRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
          bounces={true}
        >
          {tabs.map((tab) => (
            <TabButton
              key={tab.value}
              label={tab.label}
              value={tab.value}
              icon={tab.icon}
              isActive={selectedTab === tab.value}
              onPress={() => setSelectedTab(tab.value)}
              count={getTabCount(tab.value)}
            />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.loadingText}>Loading transactions...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredTransactions}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListEmptyComponent={ListEmpty}
          contentContainerStyle={styles.listPad}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={PRIMARY}
              colors={[PRIMARY]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000000",
  },

  // ✅ Tab Wrapper
  tabWrapper: {
    backgroundColor: "#000000",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingVertical: moderateScale(4),
  },
  tabScrollContent: {
    paddingHorizontal: moderateScale(12),
    gap: moderateScale(8),
    alignItems: "center",
  },

  // ✅ Tab Button
  tabButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: moderateScale(6),
    paddingHorizontal: moderateScale(12),
    borderRadius: moderateScale(20),
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: "transparent",
    minHeight: moderateScale(34),
  },
  tabButtonActive: {
    backgroundColor: "rgba(242,157,56,0.15)",
    borderColor: PRIMARY,
  },
  tabContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(5),
  },
  tabText: {
    fontSize: responsiveFont(12),
    fontWeight: "500",
    color: TEXT_MUTE,
  },
  tabTextActive: {
    color: PRIMARY,
  },
  tabBadge: {
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: moderateScale(5),
    paddingVertical: moderateScale(1),
    borderRadius: moderateScale(10),
    minWidth: moderateScale(18),
    alignItems: "center",
  },
  tabBadgeActive: {
    backgroundColor: "rgba(242,157,56,0.2)",
  },
  tabBadgeText: {
    fontSize: responsiveFont(9),
    color: TEXT_SUB,
    fontWeight: "500",
  },
  tabBadgeTextActive: {
    color: PRIMARY,
  },

  listPad: {
    paddingHorizontal: moderateScale(16),
    // ✅ Bottom padding - Bottom Nav ke liye space
    paddingBottom: moderateScale(BOTTOM_NAV_HEIGHT + 20),
  },

  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: moderateScale(12),
  },
  loadingText: {
    fontSize: responsiveFont(14),
    color: TEXT_MUTE,
    fontWeight: "500",
  },

  // ✅ Transaction Row
  txnRow: {
    flexDirection: "row",
    padding: moderateScale(14),
    marginBottom: moderateScale(8),
    gap: moderateScale(12),
    alignItems: "flex-start",
    backgroundColor: SURFACE,
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: BORDER,
  },
  iconWrap: {
    width: moderateScale(44),
    height: moderateScale(44),
    borderRadius: moderateScale(12),
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: moderateScale(2),
  },
  contentWrap: {
    flex: 1,
    gap: moderateScale(2),
  },
  row1: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    flexWrap: "wrap",
  },
  titleText: {
    fontSize: responsiveFont(14),
    fontWeight: "600",
    color: TEXT,
  },
  statusWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(3),
    paddingHorizontal: moderateScale(8),
    paddingVertical: moderateScale(2),
    borderRadius: moderateScale(10),
  },
  statusLabel: {
    fontSize: responsiveFont(10),
    fontWeight: "500",
  },
  subText: {
    fontSize: responsiveFont(12),
    color: TEXT_SUB,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
    marginTop: moderateScale(1),
  },
  dateText: {
    fontSize: responsiveFont(11),
    color: TEXT_MUTE,
  },
  timeText: {
    fontSize: responsiveFont(10),
    color: TEXT_MUTE,
    marginLeft: moderateScale(4),
  },
  amountWrap: {
    alignItems: "flex-end",
    flexShrink: 0,
    marginTop: moderateScale(2),
  },
  amountText: {
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },

  // ✅ Rejection Reason Styles
  reasonContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(6),
    marginTop: moderateScale(4),
    backgroundColor: "rgba(255,59,48,0.08)",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(8),
    borderLeftWidth: 2,
    borderLeftColor: RED,
  },
  reasonText: {
    fontSize: responsiveFont(12),
    color: RED,
    fontWeight: "400",
    flex: 1,
    lineHeight: responsiveFont(16),
  },

  // ✅ Empty State
  emptyWrap: {
    paddingVertical: moderateScale(80),
    alignItems: "center",
  },
  emptyIcon: {
    width: moderateScale(80),
    height: moderateScale(80),
    borderRadius: moderateScale(24),
    backgroundColor: SURFACE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: moderateScale(16),
  },
  emptyTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "600",
    color: TEXT,
    marginBottom: moderateScale(4),
  },
  emptySub: {
    fontSize: responsiveFont(14),
    color: TEXT_MUTE,
    textAlign: "center",
    maxWidth: moderateScale(280),
    lineHeight: responsiveFont(20),
  },
});

export default TransactionHistory;
