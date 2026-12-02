import CustomHeader from "@/component/customHeader";
import apiClient from "@/services/api";
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PRIMARY = "#F29D38";
const SURFACE = "#303030";
const BG = "#1C1C1E";
const CARD = "#2C2C2E";
const BORDER = "rgba(255,255,255,0.07)";
const TEXT = "#FFFFFF";
const TEXT_SUB = "#AEAEB2";
const TEXT_MUTE = "#636366";
const TEXT_FAINT = "#48484A";
const GREEN = "#34C759";
const RED = "#FF3B30";
const ORANGE = "#FF9500";
// ✅ BOTTOM_NAV_HEIGHT - Custom Navigation Bar ki height ke hisaab se adjust karo
const BOTTOM_NAV_HEIGHT = 80; // Apne navigation bar ki height daalo
const formatDate = (dateString) => {
  if (!dateString) return "";
  const d = new Date(dateString);
  return d.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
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
        bg: "rgba(255,149,0,0.12)",
        icon: "time-outline",
      };
    case "approved":
    case "completed":
      return {
        label: "Approved",
        color: GREEN,
        bg: "rgba(52,199,89,0.12)",
        icon: "checkmark-circle-outline",
      };
    case "rejected":
    case "failed":
      return {
        label: "Rejected",
        color: RED,
        bg: "rgba(255,59,48,0.1)",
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

// ✅ Withdrawal Row
const WithdrawalRow = ({ data, isFirst, isLast }) => {
  const { amount, status, created_at, note, bank_id, reason } = data;
  const st = getStatusConfig(status);
  const isRejected = status?.toLowerCase() === "rejected";

  const bankAccountId =
    note?.match(/bank account ID: (\d+)/)?.[1] || bank_id || "N/A";

  return (
    <View
      style={[
        styles.txnRowWrap,
        isFirst && styles.txnRowWrapFirst,
        isLast && styles.txnRowWrapLast,
        isRejected && styles.txnRowRejected,
      ]}
    >
      <View style={styles.txnRow}>
        <View
          style={[
            styles.iconWrap,
            { backgroundColor: "rgba(242,157,56,0.12)" },
          ]}
        >
          <Ionicons
            name="wallet-outline"
            size={responsiveFont(20)}
            color={PRIMARY}
          />
        </View>

        <View style={styles.contentWrap}>
          <View style={styles.row1}>
            <Text style={styles.bookingId}>Withdrawal</Text>
            <View style={[styles.statusWrap, { backgroundColor: st.bg }]}>
              <Ionicons name={st.icon} size={10} color={st.color} />
              <Text style={[styles.statusLabel, { color: st.color }]}>
                {st.label}
              </Text>
            </View>
          </View>

          <Text style={styles.locText} numberOfLines={1}>
            Bank: #{bankAccountId}
          </Text>

          {isRejected && reason && (
            <View style={styles.reasonContainer}>
              <Ionicons name="alert-circle-outline" size={14} color={RED} />
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          )}

          <Text style={styles.dateText}>{formatDate(created_at)}</Text>
        </View>

        <View style={styles.amountWrap}>
          <Text style={[styles.amountText, { color: RED }]}>-${amount}</Text>
        </View>
      </View>
    </View>
  );
};

// ✅ Booking Row
const BookingRow = ({ data, isFirst, isLast }) => {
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

  const paymentType = payment_type?.toLowerCase();
  const isCredit = paymentType === "credit";
  const isRefund = paymentType === "refund";
  const isDebit = paymentType === "debit";
  const isRejected = status?.toLowerCase() === "rejected";
  const st = getStatusConfig(status);

  const bookingData = booking || {};
  const fromLocation = bookingData.from_location || "N/A";
  const bookingType = bookingData.booking_type || "N/A";

  let iconName = "car-outline";
  let iconColor = GREEN;
  let iconBg = "rgba(52,199,89,0.12)";
  let amtColor = GREEN;
  let amtText = `+$${amount}`;
  let title = "Trip Earning";

  if (isRefund) {
    iconName = "refresh-circle-outline";
    iconColor = ORANGE;
    iconBg = "rgba(255,149,0,0.12)";
    amtColor = ORANGE;
    amtText = `+$${amount}`;
    title = "Refund";
  } else if (isDebit) {
    iconName = "arrow-up-outline";
    iconColor = RED;
    iconBg = "rgba(255,59,48,0.1)";
    amtColor = RED;
    amtText = `-$${amount}`;
    title = "Trip Payment";
  } else if (isCredit) {
    iconName = "arrow-down-outline";
    iconColor = GREEN;
    iconBg = "rgba(52,199,89,0.12)";
    amtColor = GREEN;
    amtText = `+$${amount}`;
    title = "Trip Earning";
  }

  return (
    <View
      style={[
        styles.txnRowWrap,
        isFirst && styles.txnRowWrapFirst,
        isLast && styles.txnRowWrapLast,
        isRejected && styles.txnRowRejected,
      ]}
    >
      <View style={styles.txnRow}>
        <View style={[styles.iconWrap, { backgroundColor: iconBg }]}>
          <Ionicons
            name={iconName}
            size={responsiveFont(20)}
            color={iconColor}
          />
        </View>

        <View style={styles.contentWrap}>
          <View style={styles.row1}>
            <Text style={styles.bookingId}>{title}</Text>
            <Text style={styles.bookingType}>{bookingType}</Text>
            <View style={[styles.statusWrap, { backgroundColor: st.bg }]}>
              <Ionicons name={st.icon} size={10} color={st.color} />
              <Text style={[styles.statusLabel, { color: st.color }]}>
                {st.label}
              </Text>
            </View>
          </View>

          <Text style={styles.locText} numberOfLines={1}>
            {fromLocation}
          </Text>

          {isRejected && reason && (
            <View style={styles.reasonContainer}>
              <Ionicons name="alert-circle-outline" size={14} color={RED} />
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          )}

          <Text style={styles.dateText}>{formatDate(created_at)}</Text>
        </View>

        <View style={styles.amountWrap}>
          <Text style={[styles.amountText, { color: amtColor }]}>
            {amtText}
          </Text>
        </View>
      </View>
    </View>
  );
};

// Main Transaction Row
const TransactionRow = ({ data, isFirst, isLast }) => {
  const isWithdrawal =
    data.booking_id === null && data.payment_type?.toLowerCase() === "debit";

  if (isWithdrawal) {
    return <WithdrawalRow data={data} isFirst={isFirst} isLast={isLast} />;
  }

  return <BookingRow data={data} isFirst={isFirst} isLast={isLast} />;
};

const Earning = () => {
  const [driverBalance, setDriverBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const { getUser } = useUserStore();
  const user = getUser();
  const authHeader = { Authorization: `Bearer ${user.userToken}` };

  const fetchBalance = async () => {
    try {
      const res = await apiClient.post(
        "driver-wallet-balance",
        {},
        { headers: authHeader },
      );
      setDriverBalance(res.data.balance || 0);
    } catch (e) {
      console.error("Balance error:", e);
    }
  };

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
    await Promise.all([fetchBalance(), fetchTransactions()]);
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      Promise.all([fetchBalance(), fetchTransactions()]).finally(() =>
        setLoading(false),
      );
    }, []),
  );

  const renderItem = useCallback(
    ({ item, index }) => (
      <TransactionRow
        data={item}
        isFirst={index === 0}
        isLast={index === transactions.length - 1}
      />
    ),
    [transactions.length],
  );

  const keyExtractor = useCallback(
    (item, i) => (item.id ? item.id.toString() : String(i)),
    [],
  );

  const ListHeader = () => (
    <View style={styles.headerWrap}>
      <View style={styles.balanceCard}>
        <View style={styles.balanceTop}>
          <Text style={styles.balanceLabel}>Total Earnings</Text>
          <TouchableOpacity
            style={styles.withdrawBtn}
            onPress={() => router.push("/requestWithdrawal")}
          >
            <Text style={styles.withdrawText}>Withdraw</Text>
            <Ionicons
              name="arrow-forward"
              size={responsiveFont(16)}
              color={BG}
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.balanceNumber}>${driverBalance.toFixed(2)}</Text>
        <View style={styles.balanceBottom}>
          <View style={styles.dotGreen} />
          <Text style={styles.balanceStatus}>Available for withdrawal</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <Text style={styles.sectionCount}>{transactions.length}</Text>
      </View>
    </View>
  );

  const ListEmpty = () => (
    <View style={styles.emptyWrap}>
      <View style={styles.emptyIcon}>
        <Ionicons
          name="receipt-outline"
          size={responsiveFont(48)}
          color={TEXT_MUTE}
        />
      </View>
      <Text style={styles.emptyTitle}>No transactions yet</Text>
      <Text style={styles.emptySub}>
        Complete your first ride to see earnings here
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      <CustomHeader title="Earnings" />

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ListHeaderComponent={ListHeader}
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
  listPad: {
    paddingHorizontal: moderateScale(16),
    // ✅ YAHAN CHANGE - Bottom padding increase karo
    paddingBottom: moderateScale(BOTTOM_NAV_HEIGHT + 30), // 80 + 30 = 110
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

  headerWrap: {
    marginBottom: moderateScale(8),
  },

  // Balance Card
  balanceCard: {
    backgroundColor: SURFACE,
    borderRadius: moderateScale(20),
    padding: moderateScale(20),
    marginBottom: moderateScale(24),
    borderWidth: 1,
    borderColor: BORDER,
  },
  balanceTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(4),
  },
  balanceLabel: {
    fontSize: responsiveFont(14),
    color: TEXT_SUB,
    fontWeight: "500",
  },
  withdrawBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(4),
    backgroundColor: PRIMARY,
    paddingHorizontal: moderateScale(14),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(20),
  },
  withdrawText: {
    fontSize: responsiveFont(13),
    fontWeight: "600",
    color: BG,
  },
  balanceNumber: {
    fontSize: responsiveFont(40),
    fontWeight: "700",
    color: TEXT,
    letterSpacing: -1,
    marginBottom: moderateScale(8),
  },
  balanceBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  dotGreen: {
    width: moderateScale(6),
    height: moderateScale(6),
    borderRadius: moderateScale(3),
    backgroundColor: GREEN,
  },
  balanceStatus: {
    fontSize: responsiveFont(13),
    color: TEXT_MUTE,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(14),
  },
  sectionTitle: {
    fontSize: responsiveFont(17),
    fontWeight: "600",
    color: TEXT,
  },
  sectionCount: {
    fontSize: responsiveFont(13),
    color: TEXT_MUTE,
    backgroundColor: SURFACE,
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(2),
    borderRadius: moderateScale(12),
  },

  // Transaction Card
  txnRowWrap: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    marginBottom: moderateScale(1),
  },
  txnRowWrapFirst: {
    borderTopLeftRadius: moderateScale(16),
    borderTopRightRadius: moderateScale(16),
  },
  txnRowWrapLast: {
    borderBottomLeftRadius: moderateScale(16),
    borderBottomRightRadius: moderateScale(16),
    marginBottom: 0,
  },
  txnRowRejected: {
    borderLeftWidth: 3,
    borderLeftColor: RED,
  },
  txnRow: {
    flexDirection: "row",
    padding: moderateScale(16),
    gap: moderateScale(12),
    alignItems: "center",
  },
  iconWrap: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(12),
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  contentWrap: {
    flex: 1,
    gap: moderateScale(3),
  },
  row1: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    flexWrap: "wrap",
  },
  bookingId: {
    fontSize: responsiveFont(14),
    fontWeight: "600",
    color: TEXT,
  },
  bookingType: {
    fontSize: responsiveFont(10),
    color: PRIMARY,
    fontWeight: "500",
    backgroundColor: "rgba(242,157,56,0.1)",
    paddingHorizontal: moderateScale(6),
    paddingVertical: moderateScale(1),
    borderRadius: moderateScale(4),
  },
  locText: {
    fontSize: responsiveFont(12),
    color: TEXT_SUB,
    flex: 1,
  },
  dateText: {
    fontSize: responsiveFont(11),
    color: TEXT_MUTE,
    marginTop: moderateScale(1),
  },
  statusWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(3),
    paddingHorizontal: moderateScale(6),
    paddingVertical: moderateScale(2),
    borderRadius: moderateScale(10),
  },
  statusLabel: {
    fontSize: responsiveFont(10),
    fontWeight: "500",
  },
  amountWrap: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  amountText: {
    fontSize: responsiveFont(16),
    fontWeight: "700",
  },

  // Rejection Reason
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

  // Empty State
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
    marginBottom: moderateScale(20),
  },
  emptyTitle: {
    fontSize: responsiveFont(18),
    fontWeight: "600",
    color: TEXT,
    marginBottom: moderateScale(6),
  },
  emptySub: {
    fontSize: responsiveFont(14),
    color: TEXT_MUTE,
    textAlign: "center",
    maxWidth: moderateScale(260),
    lineHeight: responsiveFont(20),
  },
});

export default Earning;
