import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  get,
  off,
  onChildAdded,
  push,
  ref,
  set,
  update,
} from "firebase/database";
import { SafeAreaView } from "react-native-safe-area-context";
import { realTimeDb } from "../../firebase";

// ---------- Responsive imports ----------
import { moderateScale, responsiveFont } from "@/utils/responsive";

interface Message {
  id: string;
  text?: string;
  message?: string;
  time: string;
  sender?: "driver" | "passenger";
  sender_id: string;
  receiver_id: string;
  timestamp: number;
  trip_id?: string;
}

interface UserInfo {
  id: number;
  name: string;
  phone: string;
  email: string;
  role: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// ✅ FIXED: Chat ID formula matching the other app
//   booking_{bookingId}
// ─────────────────────────────────────────────────────────────────────────────
const generateChatId = (bookingId: string): string => {
  return `booking_${bookingId}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// ✅ NEW: Legacy format support (passenger_driver_trip)
// ─────────────────────────────────────────────────────────────────────────────
const generateLegacyChatId = (
  passengerId: string,
  driverId: string,
  tripId: string,
): string => {
  return `${passengerId}_${driverId}_${tripId}`;
};

const Chatting = () => {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);
  const [isDriver, setIsDriver] = useState(false);
  const [passengerInfo, setPassengerInfo] = useState<any>(null);
  const [bookingInfo, setBookingInfo] = useState<any>(null);
  const [otherUserName, setOtherUserName] = useState<string>("");
  const [otherUserId, setOtherUserId] = useState<string>("");
  const [tripId, setTripId] = useState<string>("");

  const flatListRef = useRef<FlatList>(null);
  const keyboardHeight = useRef(new Animated.Value(0)).current;
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const isMounted = useRef(true);

  // ── Get current user from AsyncStorage ──────────────────────────────────
  const getCurrentUserInfo = async (): Promise<UserInfo | null> => {
    try {
      const userInfoRaw = await AsyncStorage.getItem("user_info");
      if (userInfoRaw) {
        const parsed = JSON.parse(userInfoRaw);
        return parsed?.user ?? parsed;
      }
      return null;
    } catch (error) {
      console.log("❌ Error getting user info:", error);
      return null;
    }
  };

  // ── Initialize chat ──────────────────────────────────────────────────────
  const initializeChat = async (
    userId: string,
    otherUserIdParam: string,
    bookingId: string,
  ) => {
    try {
      const isUserDriver = currentUser?.role === "driver";

      // passenger is ALWAYS first, driver is ALWAYS second
      const passengerId = isUserDriver ? otherUserIdParam : userId;
      const driverId = isUserDriver ? userId : otherUserIdParam;

      // ✅ NEW: Try booking format first (compatible with other app)
      const bookingChatId = generateChatId(bookingId);

      // ✅ Legacy format (your old format)
      const legacyChatId = generateLegacyChatId(
        passengerId,
        driverId,
        bookingId,
      );

      console.log("🔍 CHECKING CHAT FORMATS:");
      console.log("  Booking Chat ID:", bookingChatId);
      console.log("  Legacy Chat ID:", legacyChatId);

      let finalChatId = bookingChatId;
      let chatRef = ref(realTimeDb, `chats/${bookingChatId}`);

      // Check if booking format exists
      const bookingSnapshot = await get(chatRef);

      if (!bookingSnapshot.exists()) {
        // Check legacy format
        const legacyRef = ref(realTimeDb, `chats/${legacyChatId}`);
        const legacySnapshot = await get(legacyRef);

        if (legacySnapshot.exists()) {
          console.log("✅ Found existing chat in legacy format");
          finalChatId = legacyChatId;
          chatRef = legacyRef;
        } else {
          console.log(
            "🆕 No existing chat found, creating new with booking format",
          );
          // Create new chat with booking format
          chatRef = ref(realTimeDb, `chats/${bookingChatId}`);
          finalChatId = bookingChatId;
        }
      } else {
        console.log("✅ Found existing chat in booking format");
      }

      setChatId(finalChatId);
      setTripId(bookingId);

      console.log("💬 Final Chat ID:", finalChatId);
      console.log("👤 Passenger ID:", passengerId);
      console.log("🚗 Driver ID:", driverId);
      console.log("📋 Trip ID:", bookingId);

      // Check if chat exists, if not create it
      const chatSnapshot = await get(chatRef);

      if (!chatSnapshot.exists()) {
        await set(chatRef, {
          passenger_id: passengerId,
          driver_id: driverId,
          booking_id: bookingId,
          trip_id: bookingId,
          created_at: Date.now(),
          last_message: "",
          last_message_time: Date.now(),
          last_message_sender: null,
        });
        console.log("✅ New chat node created");

        // Send welcome message
        const messagesRef = ref(realTimeDb, `chats/${finalChatId}/messages`);
        const welcomeRef = push(messagesRef);
        const userName = currentUser?.name ?? "Driver";
        await set(welcomeRef, {
          text: `Hello! I'm ${currentUser?.role === "driver" ? "your driver" : "here to help"}. How can I assist you?`,
          sender_id: userId,
          receiver_id: otherUserIdParam,
          timestamp: Date.now(),
          trip_id: bookingId,
        });
        console.log("✅ Welcome message sent");
      }

      // ── Load existing messages ───────────────────────────────────────────
      const messagesRef = ref(realTimeDb, `chats/${finalChatId}/messages`);
      const messagesSnapshot = await get(messagesRef);
      const messagesData = messagesSnapshot.val();

      let messageList: Message[] = [];
      if (messagesData) {
        messageList = Object.keys(messagesData)
          .map((key) => ({ id: key, ...messagesData[key] }))
          .sort((a, b) => a.timestamp - b.timestamp);

        console.log(`📋 Loaded ${messageList.length} messages`);
      }

      if (isMounted.current) {
        setMessages(messageList);
        setLoading(false);
      }

      // ── Real-time listener ───────────────────────────────────────────────
      if (unsubscribeRef.current) unsubscribeRef.current();

      const listenerCallback = onChildAdded(messagesRef, (snapshot) => {
        const messageData = snapshot.val();
        const message: Message = {
          id: snapshot.key,
          ...messageData,
          // ✅ Ensure both fields are available
          text: messageData.text || messageData.message || "",
        };

        console.log("📨 New message received:", message);

        if (isMounted.current) {
          setMessages((prev) => {
            if (prev.some((msg) => msg.id === message.id)) return prev;
            return [...prev, message].sort((a, b) => a.timestamp - b.timestamp);
          });
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);
        }
      });

      unsubscribeRef.current = () =>
        off(messagesRef, "child_added", listenerCallback);
    } catch (error) {
      console.log("❌ Initialize chat error:", error);
      if (isMounted.current) {
        setLoading(false);
        Alert.alert("Error", "Failed to load chat. Please try again.");
      }
    }
  };

  // ── Send message ─────────────────────────────────────────────────────────
  const handleSendMessage = async () => {
    if (!inputText.trim() || sending || !chatId || !currentUser) return;

    const messageText = inputText.trim();
    setInputText("");
    setSending(true);

    const receiverId = otherUserId || params.driverId || passengerInfo?.id;
    if (!receiverId) {
      Alert.alert("Error", "Receiver not found");
      setSending(false);
      return;
    }

    const messagesRef = ref(realTimeDb, `chats/${chatId}/messages`);
    const newMessageRef = push(messagesRef);
    const timestamp = Date.now();

    try {
      await set(newMessageRef, {
        text: messageText, // ✅ Use 'text' field (matches other app)
        sender_id: String(currentUser.id),
        receiver_id: String(receiverId),
        timestamp,
        trip_id: tripId,
      });

      await update(ref(realTimeDb, `chats/${chatId}`), {
        last_message: messageText,
        last_message_time: timestamp,
        last_message_sender: String(currentUser.id),
      });

      console.log("✅ Message sent");
    } catch (error) {
      console.log("❌ Send message error:", error);
      Alert.alert("Error", "Failed to send message");
    } finally {
      if (isMounted.current) setSending(false);
    }
  };

  // ── Bootstrap ────────────────────────────────────────────────────────────
  useEffect(() => {
    isMounted.current = true;

    const init = async () => {
      setLoading(true);
      setMessages([]);
      setChatId(null);

      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }

      try {
        const user = await getCurrentUserInfo();
        if (!user) {
          Alert.alert("Error", "Please login again");
          router.back();
          return;
        }
        setCurrentUser(user);

        let passengerData: any = null;
        let bookingData: any = null;
        let otherUserIdTemp: string | null = null;
        let isUserDriver = false;
        let bookingId = "";

        try {
          if (params.passenger) {
            passengerData = JSON.parse(params.passenger as string);
            setPassengerInfo(passengerData);
            otherUserIdTemp = String(passengerData.id);
            setOtherUserName(passengerData.name ?? "Passenger");
          }

          if (params.booking) {
            bookingData = JSON.parse(params.booking as string);
            setBookingInfo(bookingData);
            // ✅ Better booking ID extraction
            bookingId = String(
              bookingData.id ??
                bookingData.booking_id ??
                bookingData.trip_id ??
                "",
            );
          }

          if (params.driverId) {
            otherUserIdTemp = params.driverId as string;
          }
        } catch (e) {
          console.log("❌ Params parse error:", e);
        }

        // Determine role
        if (user.role === "driver") {
          isUserDriver = true;
          if (passengerData?.id) otherUserIdTemp = String(passengerData.id);
        } else {
          isUserDriver = false;
          if (params.driverId) {
            otherUserIdTemp = params.driverId as string;
          } else if (bookingData?.driver_id) {
            otherUserIdTemp = String(bookingData.driver_id);
          }
        }

        setIsDriver(isUserDriver);
        setOtherUserId(otherUserIdTemp ?? "");

        console.log("🚗 Is Driver:", isUserDriver);
        console.log("👤 Other User ID:", otherUserIdTemp);
        console.log("📋 Booking ID:", bookingId);

        if (!otherUserIdTemp) {
          Alert.alert("Error", "Other user information missing");
          router.back();
          return;
        }
        if (!bookingId) {
          Alert.alert("Error", "Trip information missing");
          router.back();
          return;
        }

        const currentUserId = String(user.id);
        await initializeChat(currentUserId, otherUserIdTemp, bookingId);
      } catch (error) {
        console.log("❌ Init error:", error);
        if (isMounted.current) {
          setLoading(false);
          Alert.alert("Error", "Failed to initialize chat");
        }
      }
    };

    init();

    return () => {
      isMounted.current = false;
      if (unsubscribeRef.current) unsubscribeRef.current();
    };
  }, [params.passenger, params.booking, params.driverId]);

  // ── Keyboard listeners ───────────────────────────────────────────────────
  useEffect(() => {
    const keyboardWillShow = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      (e) => {
        Animated.timing(keyboardHeight, {
          toValue:
            Platform.OS === "ios"
              ? e.endCoordinates.height - moderateScale(34)
              : e.endCoordinates.height,
          duration: e.duration || 250,
          useNativeDriver: false,
        }).start(() => {
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);
        });
      },
    );

    const keyboardWillHide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      (e) => {
        Animated.timing(keyboardHeight, {
          toValue: 0,
          duration: e.duration || 250,
          useNativeDriver: false,
        }).start();
      },
    );

    return () => {
      keyboardWillShow.remove();
      keyboardWillHide.remove();
    };
  }, []);
  
  // ── Render message ───────────────────────────────────────────────────────
  const renderItem = ({ item }: { item: Message }) => {
    // ✅ Fixed: Check both sender_id and sender field
    const isCurrentUser =
      item.sender_id === String(currentUser?.id) ||
      (item.sender === "driver" && currentUser?.role === "driver") ||
      (item.sender === "passenger" && currentUser?.role !== "driver");

    const time = item.timestamp
      ? new Date(item.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : (item.time ?? "");

    // ✅ Support both "text" and "message" field
    const messageText = item.text ?? item.message ?? "";

    return (
      <View
        style={[
          styles.messageWrapper,
          isCurrentUser ? styles.driverWrapper : styles.passengerWrapper,
        ]}
      >
        <View
          style={[
            styles.bubble,
            isCurrentUser ? styles.driverBubble : styles.passengerBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isCurrentUser ? styles.driverText : styles.passengerText,
            ]}
          >
            {messageText}
          </Text>
        </View>
        <Text
          style={[
            styles.timeText,
            isCurrentUser ? styles.driverTime : styles.passengerTime,
          ]}
        >
          {time}
        </Text>
      </View>
    );
  };

  const getDisplayName = () => {
    if (otherUserName) return otherUserName;
    if (isDriver) return passengerInfo?.name ?? "Passenger";
    return currentUser?.name ?? "User";
  };

  // ── Loading screen ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF9F29" />
        <Text style={styles.loadingText}>Loading chat...</Text>
      </View>
    );
  }

  // ── Main render ──────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <SafeAreaView style={styles.mainContainer}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backArrow}>‹</Text>
          </TouchableOpacity>

          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarIcon}>👤</Text>
            </View>
          </View>

          <View style={styles.headerInfo}>
            <Text style={styles.profileName} numberOfLines={1}>
              {getDisplayName()}
            </Text>
            <Text style={styles.activeStatus}>● Online</Text>
          </View>

          {/* Show booking info in header */}
          {bookingInfo && (
            <View style={styles.tripBadge}>
              <Text style={styles.tripBadgeText}>#{bookingInfo.id}</Text>
            </View>
          )}
        </View>

        {/* Booking strip */}
        {bookingInfo && (
          <View style={styles.bookingStrip}>
            <Text style={styles.bookingStripText} numberOfLines={1}>
              📍 {bookingInfo.from_location ?? "Pickup"} →{" "}
              {bookingInfo.to_location ?? "Dropoff"}
            </Text>
          </View>
        )}

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.chatListContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                No messages yet. Start the conversation!
              </Text>
            </View>
          }
        />

        {/* Input */}
        <Animated.View
          style={[styles.inputWrapper, { marginBottom: keyboardHeight }]}
        >
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor="rgba(255, 255, 255, 0.4)"
              value={inputText}
              onChangeText={setInputText}
              autoCapitalize="sentences"
              autoCorrect
              returnKeyType="send"
              onSubmitEditing={handleSendMessage}
              editable={!sending}
            />
            <TouchableOpacity
              activeOpacity={0.8}
              style={[styles.sendButton, sending && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#FF9F29" />
              ) : (
                <Text style={styles.sendButtonIcon}>➤</Text>
              )}
            </TouchableOpacity>
          </View>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: "#000000" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
  },
  loadingText: {
    color: "#FFFFFF",
    marginTop: moderateScale(12),
    fontSize: responsiveFont(14),
  },

  // header
  header: {
    height: moderateScale(70),
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: moderateScale(16),
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
    backgroundColor: "#000000",
  },
  backButton: {
    paddingRight: moderateScale(12),
    paddingLeft: moderateScale(4),
  },
  backArrow: {
    color: "#FF9F29",
    fontSize: responsiveFont(38),
    fontWeight: "300",
    marginTop: moderateScale(-4),
  },
  avatarContainer: { marginRight: moderateScale(12) },
  avatar: {
    width: moderateScale(42),
    height: moderateScale(42),
    borderRadius: moderateScale(21),
    backgroundColor: "#1A1A1E",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  avatarIcon: { fontSize: responsiveFont(18), opacity: 0.6 },
  headerInfo: { flex: 1, justifyContent: "center" },
  profileName: {
    color: "#FF9F29",
    fontSize: responsiveFont(16),
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  activeStatus: {
    color: "#2ECC71",
    fontSize: responsiveFont(12),
    fontWeight: "500",
    marginTop: moderateScale(2),
  },
  tripBadge: {
    backgroundColor: "#1A1A1E",
    borderRadius: moderateScale(8),
    paddingHorizontal: moderateScale(8),
    paddingVertical: moderateScale(4),
    borderWidth: 1,
    borderColor: "rgba(255,159,41,0.3)",
  },
  tripBadgeText: {
    color: "#FF9F29",
    fontSize: responsiveFont(11),
    fontWeight: "600",
  },

  // booking strip
  bookingStrip: {
    backgroundColor: "#0D0D0D",
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(7),
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  bookingStripText: {
    color: "rgba(255,255,255,0.45)",
    fontSize: responsiveFont(11),
    textAlign: "center",
  },

  // messages
  chatListContent: {
    paddingHorizontal: moderateScale(16),
    paddingTop: moderateScale(16),
    paddingBottom: moderateScale(16),
    flexGrow: 1,
  },
  messageWrapper: {
    marginBottom: moderateScale(16),
    maxWidth: "80%",
  },
  driverWrapper: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  passengerWrapper: {
    alignSelf: "flex-start",
    alignItems: "flex-start",
  },
  bubble: {
    borderRadius: moderateScale(24),
    paddingVertical: moderateScale(12),
    paddingHorizontal: moderateScale(16),
  },
  driverBubble: {
    backgroundColor: "#FF9F29",
    borderTopRightRadius: moderateScale(4),
  },
  passengerBubble: {
    backgroundColor: "#1C1C1E",
    borderTopLeftRadius: moderateScale(4),
  },
  messageText: {
    fontSize: responsiveFont(15),
    lineHeight: moderateScale(20),
    fontWeight: "500",
  },
  driverText: { color: "#000000" },
  passengerText: { color: "#FFFFFF" },
  timeText: {
    fontSize: responsiveFont(10),
    color: "rgba(255,255,255,0.4)",
    marginTop: moderateScale(4),
    fontWeight: "500",
  },
  driverTime: { marginRight: moderateScale(4) },
  passengerTime: { marginLeft: moderateScale(4) },

  // input
  inputWrapper: { backgroundColor: "#050505" },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: moderateScale(14),
    paddingVertical: moderateScale(12),
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingBottom:
      Platform.OS === "ios" ? moderateScale(24) : moderateScale(16),
  },
  textInput: {
    flex: 1,
    height: moderateScale(48),
    backgroundColor: "#1C1C1E",
    borderRadius: moderateScale(24),
    paddingHorizontal: moderateScale(20),
    color: "#FFFFFF",
    fontSize: responsiveFont(15),
    marginRight: moderateScale(10),
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  sendButton: {
    width: moderateScale(48),
    height: moderateScale(48),
    borderRadius: moderateScale(24),
    backgroundColor: "#1A1A1E",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  sendButtonDisabled: { opacity: 0.6 },
  sendButtonIcon: {
    color: "#FF9F29",
    fontSize: responsiveFont(18),
    marginLeft: moderateScale(2),
    transform: [{ rotate: "-15deg" }],
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: moderateScale(50),
  },
  emptyText: {
    color: "#8E8E93",
    fontSize: responsiveFont(14),
    textAlign: "center",
  },
});

export default Chatting;
