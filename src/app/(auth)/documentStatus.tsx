import CustomButton from "@/component/customButton";
import CustomHeader from "@/component/customHeader";
import DocumentViewBtn from "@/component/documentViewbtn";
import UploadBtn from "@/component/uploadBtn";
import apiClient from "@/services/api";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Base design width: 375 (standard small iPhone). Everything scales relative to this.
const BASE_WIDTH = 375;

const DocumentStatus = () => {
  const { docDetails, accessToken } = useLocalSearchParams();
  const router = useRouter();
  const { width, height } = useWindowDimensions();

  // scale() scales a size proportionally to screen width, clamped so it
  // doesn't get absurdly big on tablets or absurdly small on tiny phones.
  const scale = useCallback(
    (size: number) => {
      const newSize = (width / BASE_WIDTH) * size;
      return Math.max(size * 0.85, Math.min(newSize, size * 1.4));
    },
    [width],
  );

  const styles = makeStyles(width, height, scale);

  const docs = docDetails ? JSON.parse(docDetails as string) : {};
  const [documents, setDocuments] = useState<any>({});
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const allDocs = [
    { key: "tlc_licence", title: "TLC License" },
    { key: "chauffeur_licence", title: "Chauffeur License" },
    { key: "insurance_document", title: "Insurance Document" },
    { key: "vehicle_registration", title: "Vehicle Registration" },
    { key: "inspection_sticker", title: "Inspection Sticker" },
    { key: "diamond_sticker", title: "Diamond Sticker" },
  ];

  const rejectedDocs = allDocs.filter(
    (doc) => docs[`${doc.key}_approved`] === 0,
  );

  const pickDocument = async (docName: string) => {
    try {
      const response = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: ["image/*", "application/pdf"],
      });

      if (response.canceled) return;

      const fileData = response.assets[0];

      setDocuments((prev: any) => ({
        ...prev,
        [docName]: fileData,
      }));
    } catch (error) {
      console.log("Document Picker Error:", error);
    }
  };

  const handleViewDocument = (file: any) => {
    if (!file?.uri) return;

    router.push({
      pathname: "/(auth)/viewDocument",
      params: {
        type: file.mimeType || "application/octet-stream",
        source: file.uri,
      },
    });
  };

  const reUploadDocument = async (fieldName: string) => {
    try {
      const file = documents[fieldName];
      if (!file) {
        Alert.alert("Document Required", "Please select a document first.");
        return;
      }
      setUploadingDoc(fieldName);
      const formData = new FormData();
      formData.append(fieldName, {
        uri: Platform.OS === "ios" ? file.uri.replace("file://", "") : file.uri,
        type: file.mimeType || "application/octet-stream",
        name: file.name || `${fieldName}.jpg`,
      } as any);
      const response = await apiClient.post("upload-rejected-doc", formData, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "multipart/form-data",
        },
      });

      if (response.data) {
        Alert.alert("Success", "Document uploaded successfully.");
      }
    } catch (error: any) {
      Alert.alert(
        "Upload Failed",
        error?.response?.data?.message || "Something went wrong.",
      );
    } finally {
      setUploadingDoc(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Re-upload Document" backBtn={true} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.header}>Re-upload Required</Text>

        <Text style={styles.subHeader}>
          The following documents were rejected. Please upload corrected
          versions.
        </Text>

        {rejectedDocs.length > 0 ? (
          rejectedDocs.map((doc) => (
            <View key={doc.key} style={styles.card}>
              <Text style={styles.docTitle}>{doc.title}</Text>

              <Text style={styles.note}>
                Reason: {docs[`${doc.key}_note`] || "No reason provided"}
              </Text>

              <View style={styles.uploadBtnWrap}>
                <UploadBtn
                  title="Select Document"
                  onPress={() => pickDocument(doc.key)}
                />
              </View>

              {documents[doc.key]?.uri && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  //   onPress={() => handleViewDocument(documents[doc.key])}
                  onPress={() =>
                    router.push({
                      pathname: "/(auth)/viewDocument",
                      params: {
                        type:
                          documents[doc.key].mimeType ||
                          "application/octet-stream",
                        source: documents[doc.key].uri,
                      },
                    })
                  }
                  style={styles.docViewWrap}
                >
                  <DocumentViewBtn
                    title={documents[doc.key].name}
                    type={documents[doc.key].mimeType}
                  />
                </TouchableOpacity>
              )}

              <View style={styles.uploadActionWrap}>
                {uploadingDoc === doc.key ? (
                  <ActivityIndicator color="#F29D38" />
                ) : (
                  <CustomButton
                    title="Upload"
                    btnType="bordered"
                    onPress={() => reUploadDocument(doc.key)}
                  />
                )}
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              All documents are under verification.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default DocumentStatus;

const makeStyles = (
  width: number,
  height: number,
  scale: (n: number) => number,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#000",
    },

    scrollContent: {
      padding: width * 0.05,
      paddingBottom: scale(50),
    },

    header: {
      color: "#F29D38",
      fontSize: scale(24),
      fontWeight: "700",
    },

    subHeader: {
      color: "#A0A0A0",
      fontSize: scale(14),
      marginTop: scale(10),
      marginBottom: scale(25),
      lineHeight: scale(20),
    },

    card: {
      backgroundColor: "#1A1A1A",
      borderRadius: scale(14),
      padding: scale(18),
      marginBottom: scale(18),
      borderLeftWidth: 4,
      borderLeftColor: "#F29D38",
    },

    docTitle: {
      color: "#FFF",
      fontSize: scale(18),
      fontWeight: "700",
    },

    note: {
      color: "#FFB74D",
      marginTop: scale(6),
      fontSize: scale(13),
      lineHeight: scale(18),
    },

    uploadBtnWrap: {
      marginTop: scale(15),
    },

    docViewWrap: {
      marginTop: scale(10),
    },

    uploadActionWrap: {
      marginTop: scale(15),
    },

    emptyContainer: {
      marginTop: scale(80),
      alignItems: "center",
    },

    emptyText: {
      color: "#FFF",
      fontSize: scale(16),
    },
  });
