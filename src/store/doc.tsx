import CustomHeader from "@/component/customHeader";
import apiClient from "@/services/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Document type definition
interface DocumentItem {
  id: string;
  title: string;
  url: string;
  approved: number;
  note: string | null;
  type: "pdf" | "image";
}

const Document = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchDriverData = async () => {
      try {
        setLoading(true);
        const token = await AsyncStorage.getItem("access_token");
        if (!token) {
          Alert.alert("Error", "Please login again");
          return;
        }
        console.log("This is token", token);

        const userInfoStr = await AsyncStorage.getItem("user_info");
        if (!userInfoStr) {
          Alert.alert("Error", "User information not found");
          return;
        }

        const userInfo = JSON.parse(userInfoStr);
        console.log("User Info:", userInfo);

        const response = await apiClient.post(
          "driver/documents/get",
          { driver_id: userInfo.id },
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        console.log("API Response:", response.data);

        if (response?.data?.status && response?.data?.data) {
          // Handle both single object and array responses
          const rawData = Array.isArray(response.data.data)
            ? response.data.data[0]
            : response.data.data;

          if (!rawData) {
            Alert.alert("Error", "No document data found");
            return;
          }

          // Dynamic document mapping with type detection
          const documentConfigs = [
            { id: "1", key: "tlc_licence", title: "TLC Licence" },
            { id: "2", key: "chauffeur_licence", title: "Chauffeur Licence" },
            {
              id: "3",
              key: "vehicle_registration",
              title: "Vehicle Registration",
            },
            { id: "4", key: "insurance_document", title: "Insurance Document" },
            { id: "5", key: "inspection_sticker", title: "Inspection Sticker" },
            { id: "6", key: "diamond_sticker", title: "Diamond Sticker" },
          ];

          const formattedDocs: DocumentItem[] = documentConfigs
            .map((config) => {
              const url = rawData[config.key];
              if (!url) return null; // Skip if URL doesn't exist

              // Detect document type based on file extension
              const isPdf = url.toLowerCase().includes(".pdf");

              return {
                id: config.id,
                title: config.title,
                url: url,
                approved: rawData[`${config.key}_approved`] || 0,
                note: rawData[`${config.key}_note`] || null,
                type: isPdf ? "pdf" : "image",
              };
            })
            .filter((doc): doc is DocumentItem => doc !== null);

          setDocuments(formattedDocs);
        } else {
          Alert.alert("Error", response?.data?.message || "No documents found");
        }
      } catch (error: any) {
        console.error("Fetch Error:", error);
        const errorMsg =
          error?.response?.data?.message ||
          error?.message ||
          "Something went wrong";
        Alert.alert("Error", errorMsg);
      } finally {
        setLoading(false);
      }
    };

    fetchDriverData();
  }, []);

  const handleViewDocument = (
    url: string,
    title: string,
    type: "pdf" | "image",
  ) => {
    if (!url) {
      Alert.alert("Error", "Document URL not available");
      return;
    }

    // Navigate to document viewer with all necessary params
    router.push({
      pathname: "/documentViewer",
      params: {
        source: url,
        type: type,
        title: title,
      },
    });
  };

  const renderDocCard = ({ item }: { item: DocumentItem }) => {
    const isApproved = item.approved === 1;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.docTitle}>{item.title}</Text>
          <View
            style={[
              styles.badge,
              isApproved ? styles.approvedBadge : styles.pendingBadge,
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                isApproved ? styles.approvedText : styles.pendingText,
              ]}
            >
              {isApproved ? "Approved" : "Pending"}
            </Text>
          </View>
        </View>

        {item.note && (
          <View style={styles.noteContainer}>
            <Text style={styles.noteLabel}>Admin Note:</Text>
            <Text style={styles.noteText}>{item.note}</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.viewButton}
          onPress={() => handleViewDocument(item.url, item.title, item.type)}
          activeOpacity={0.7}
        >
          <Text style={styles.viewButtonText}>View Document</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Documents" backBtn={true} />
      {loading ? (
        <View style={styles.centerFallback}>
          <ActivityIndicator size="large" color="#F39E3A" />
        </View>
      ) : documents.length === 0 ? (
        <View style={styles.centerFallback}>
          <Text style={styles.noDocumentsText}>No documents found</Text>
        </View>
      ) : (
        <FlatList
          data={documents}
          keyExtractor={(item) => item.id}
          renderItem={renderDocCard}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
};

export default Document;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  card: {
    backgroundColor: "#1C1C1E",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2C2C2E",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  docTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  docTypeContainer: {
    marginBottom: 10,
  },
  docTypeText: {
    color: "#8E8E93",
    fontSize: 12,
    fontWeight: "500",
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  approvedBadge: {
    backgroundColor: "rgba(52, 199, 89, 0.15)",
  },
  pendingBadge: {
    backgroundColor: "rgba(255, 149, 0, 0.15)",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  approvedText: {
    color: "#34C759",
  },
  pendingText: {
    color: "#FF9500",
  },
  noteContainer: {
    backgroundColor: "rgba(255, 59, 48, 0.1)",
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
    borderLeftWidth: 3,
    borderLeftColor: "#FF3B30",
  },
  noteLabel: {
    color: "#FF3B30",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 2,
  },
  noteText: {
    color: "#E5E5EA",
    fontSize: 13,
  },
  viewButton: {
    backgroundColor: "#2C2C2E",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#3A3A3C",
  },
  viewButtonText: {
    color: "#F39E3A",
    fontSize: 14,
    fontWeight: "600",
  },
  centerFallback: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  noDocumentsText: {
    color: "#8E8E93",
    fontSize: 16,
  },
});
