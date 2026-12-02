// app/context/NetworkContext.tsx
import apiClient from "@/services/api";
import NetInfo from "@react-native-community/netinfo";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  Alert, 
  Modal,
  Platform,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
// ==================== COLORS ====================
const COLORS = {
  primary: "#F29D38",
  secondary: "#000000",
  white: "#FFFFFF",
  lightGray: "#F5F5F5",
  darkGray: "#333333",
  gray: "#666666",
  red: "#FF4444",
};
// ==================== TYPES ====================
interface NetworkContextType {
  isConnected: boolean;
}
interface NetworkProviderProps {
  children: ReactNode;
}
// ==================== CONTEXT ====================
const NetworkContext = createContext<NetworkContextType | undefined>(undefined);
export const useNetwork = () => {
  const context = useContext(NetworkContext);
  if (!context)
    throw new Error("useNetwork must be used within NetworkProvider");
  return context;
};

// ==================== TOAST HELPER ====================
const showToast = (message: string, isLong: boolean = false) => {
  if (Platform.OS === "android") {
    ToastAndroid.showWithGravity(
      message,
      isLong ? ToastAndroid.LONG : ToastAndroid.SHORT,
      ToastAndroid.CENTER,
    );
  } else {
    Alert.alert("", message);
  }
};


// ==================== MAIN PROVIDER ====================
export const NetworkProvider: React.FC<NetworkProviderProps> = ({
  children,
}) => {
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [wasOffline, setWasOffline] = useState<boolean>(false);

  useEffect(() => {
    // 🔥 INTERNET MONITOR
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = state.isConnected ?? false;

      setIsConnected(connected);

      if (!connected) {
        setIsModalVisible(true);
        setWasOffline(true);
        showToast(" No Internet Connection!", true);
      } else {
        setIsModalVisible(false);
        if (wasOffline) {
          setWasOffline(false);
          showToast(" Internet Connected!", false);
        }
      }
    });

    // 🔥 INITIAL CHECK
    NetInfo.fetch().then((state) => {
      const connected = state.isConnected ?? false;
      setIsConnected(connected);
      if (!connected) {
        setIsModalVisible(true);
        setWasOffline(true);
      } else {
        setIsModalVisible(false);
        setWasOffline(false);
      }
    });

    // 🔥 API INTERCEPTOR
    setupApiInterceptor();

    return () => {
      unsubscribe();
    };
  }, [wasOffline]);

  // ==================== API INTERCEPTOR ====================
  const setupApiInterceptor = () => {
    apiClient.interceptors.request.use(
      async (config) => {
        const netInfo = await NetInfo.fetch();
        if (!netInfo.isConnected) {
          showToast("❌ No Internet! Please connect.", true);
          return Promise.reject({
            message: "No internet connection",
            code: "NO_INTERNET",
          });
        }
        return config;
      },
      (error) => Promise.reject(error),
    );
  };

  return (
    <NetworkContext.Provider value={{ isConnected }}>
      {children}

      {/* ==================== GLOBAL MODAL WITH PRIMARY COLOR ==================== */}
      <Modal
        transparent={true}
        visible={isModalVisible}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {/* Primary Color Header */}
            <View style={styles.headerContainer}>
              <View style={styles.iconContainer}>
                <Text style={styles.icon}>📶</Text>
              </View>
              <Text style={styles.title}>No Internet Connection</Text>
            </View>

            {/* Content */}
            <View style={styles.contentContainer}>
              <Text style={styles.message}>
                Please check your internet connection{"\n"}
                and try again.
              </Text>

              <View style={styles.statusContainer}>
                <View
                  style={[styles.statusDot, { backgroundColor: COLORS.red }]}
                />
                <Text style={styles.statusText}>Disconnected</Text>
              </View>

              {/* Primary Color Button */}
              <View style={styles.buttonContainer}>
                <View style={styles.button}>
                  <Text style={styles.buttonText}>
                    Waiting for Connection...
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </NetworkContext.Provider>
  );
};

// ==================== STYLES ====================
const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)", // Dark overlay
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    width: "92%",
    maxWidth: 360,
    overflow: "hidden",
    elevation: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },

  headerContainer: {
    backgroundColor: COLORS.primary, // Primary color
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: "center",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  iconContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    shadowColor: COLORS.secondary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  icon: {
    fontSize: 35,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.white, // White text on primary background
    letterSpacing: 0.5,
  },
  contentContainer: {
    padding: 24,
    paddingTop: 20,
    alignItems: "center",
    backgroundColor: COLORS.white,
  },
  message: {
    fontSize: 14,
    color: COLORS.darkGray,
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 22,
    fontWeight: "500",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF5F5",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#FFE5E5",
    marginBottom: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    color: COLORS.gray,
    fontWeight: "600",
  },
  buttonContainer: {
    width: "100%",
  },
  button: {
    backgroundColor: COLORS.primary, // Primary color
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: "center",
    width: "100%",
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
});

export default NetworkProvider;
