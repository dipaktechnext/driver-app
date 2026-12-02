// app/(auth)/documentUpload.tsx
import CustomButton from "@/component/customButton";
import CustomHeader from "@/component/customHeader";
import DocumentViewBtn from "@/component/documentViewbtn";
import Spacer from "@/component/spacer";
import UploadBtn from "@/component/uploadBtn";
import { colors } from "@/constant/color";
import apiClient from "@/services/api";
import { useSignupStore } from "@/store/signupStore";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Base design width: 375 (standard small iPhone). Everything scales relative to this.
const BASE_WIDTH = 375;
const DocumentUpload = () => {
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
  const [documents, setDocuments] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  const [isWaitingForApproval, setIsWaitingForApproval] = useState(false);
  // Profile Picture States
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [profileImageBase64, setProfileImageBase64] = useState<string | null>(
    null,
  );
  const [imageLoading, setImageLoading] = useState(false);
  // Official Expo SDK Permission Hooks
  const [cameraPermission, requestCameraPermission] =
    ImagePicker.useCameraPermissions();
  const [libraryPermission, requestLibraryPermission] =
    ImagePicker.useMediaLibraryPermissions();

  const { getSignupData } = useSignupStore();
  const signupData = getSignupData();

  useEffect(() => {
    if (isWaitingForApproval) {
      const timer = setTimeout(() => {
        router.replace("/(auth)/login");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [isWaitingForApproval]);

  // Profile Picture Functions
  const pickProfileImage = async () => {
    try {
      setImageLoading(true);

      const permissionResult = await requestLibraryPermission();
      if (!permissionResult.granted) {
        Alert.alert(
          "Permission Required",
          "We need access to your photos to set a profile picture.",
        );
        setImageLoading(false);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        setProfileImage(asset.uri);
        if (asset.base64) {
          setProfileImageBase64(asset.base64);
        }
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "Failed to pick image. Please try again.");
    } finally {
      setImageLoading(false);
    }
  };

  const openCamera = async () => {
    try {
      setImageLoading(true);

      const permissionResult = await requestCameraPermission();
      if (!permissionResult.granted) {
        Alert.alert(
          "Permission Required",
          "We need camera access to take a photo.",
        );
        setImageLoading(false);
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        setProfileImage(asset.uri);
        if (asset.base64) {
          setProfileImageBase64(asset.base64);
        }
      }
    } catch (error) {
      console.error("Error opening camera:", error);
      Alert.alert("Error", "Failed to open camera. Please try again.");
    } finally {
      setImageLoading(false);
    }
  };

  const showImagePickerOptions = () => {
    Alert.alert(
      "Profile Picture",
      "Choose an option",
      [
        { text: "Take Photo", onPress: openCamera },
        { text: "Choose from Gallery", onPress: pickProfileImage },
        {
          text: "Remove Photo",
          style: "destructive",
          onPress: () => {
            setProfileImage(null);
            setProfileImageBase64(null);
          },
        },
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true },
    );
  };

  // Document Functions
  const pickDocument = async (docName: string) => {
    try {
      const response = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
        type: ["image/*", "application/pdf"],
      });
      if (response.canceled) return;
      const fileData = response.assets[0];
      setDocuments((prev: any) => ({ ...prev, [docName]: fileData }));
    } catch (err) {
      console.log("Document Picker Error:", err);
    }
  };

  // const handleViewDocument = (file: any) => {
  //   if (file && file.uri) {
  //     // mimeType check ko thoda safe banate hain
  //     const isPdf =
  //       file.mimeType === "application/pdf" || file.name?.endsWith(".pdf");

  //     router.push({
  //       pathname: "/(auth)/viewDocument",
  //       params: {
  //         type: isPdf ? "pdf" : "image",
  //         source: encodeURIComponent(file.uri), // 👈 URI ko encode karke bhejo taaki special characters router break na karein
  //       },
  //     });
  //   }
  // };

  // In documentUpload.tsx - handleViewDocument function
  const handleViewDocument = (file: any) => {
    if (file && file.uri) {
      // Check if it's PDF based on mimeType or file extension
      const isPdf =
        file.mimeType === "application/pdf" ||
        file.name?.toLowerCase().endsWith(".pdf");

      console.log("📄 Viewing document:", {
        name: file.name,
        type: file.mimeType,
        uri: file.uri,
        isPdf: isPdf,
      });

      router.push({
        pathname: "/(auth)/viewDocument",
        params: {
          type: isPdf ? "pdf" : "image",
          source: encodeURIComponent(file.uri), // Encode URI for safe navigation
        },
      });
    }
  };

  const uploadDocument = async () => {
    setError(null);
    setLoading(true);
    if (!profileImage) {
      Alert.alert("Error", "Please upload a profile picture.");
      setLoading(false);
      return;
    }
    try {
      const formData = new FormData();
      formData.append("name", String(signupData.name || "").trim());
      formData.append("phone", String(signupData.phone || "").trim());
      formData.append(
        "email",
        String(signupData.email || "")
          .trim()
          .toLowerCase(),
      );
      formData.append("password", String(signupData.password || ""));
      formData.append(
        "password_confirmation",
        String(signupData.confirmPassword || ""),
      );

      // Profile picture attachment with fixed backend payload key
      if (profileImage) {
        const filename = profileImage.split("/").pop() || "profile.jpg";
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : "image/jpeg";

        formData.append("profile_photo", {
          uri:
            Platform.OS === "ios"
              ? profileImage.replace("file://", "")
              : profileImage,
          type: type,
          name: filename,
        } as any);
      }

      const fileKeys = [
        "tlc_licence",
        "chauffeur_licence",
        "insurance_document",
        "vehicle_registration",
        "inspection_sticker",
        "diamond_sticker",
      ];

      fileKeys.forEach((key) => {
        const file = documents[key];
        if (file && file.uri) {
          formData.append(key, {
            uri:
              Platform.OS === "ios"
                ? file.uri.replace("file://", "")
                : file.uri,
            type: file.mimeType || "application/octet-stream",
            name: file.name || `${key}_document.jpg`,
          } as any);
        }
      });

      const response = await apiClient.post("registration", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (response.data) setIsWaitingForApproval(true);
    } catch (xhrError: any) {
      const errorResponse = xhrError.response?.data?.errors;
      if (errorResponse) {
        setError(errorResponse);
      } else {
        Alert.alert(
          "Error",
          xhrError.response?.data?.message || "Something went wrong.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  if (isWaitingForApproval) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.approvalContainer}>
          <Text style={styles.approvalIcon}>⏳</Text>
          <Spacer direction="vertical" value={scale(20)} />
          <Text style={styles.approvalTitle}>Waiting for Approval</Text>
          <Spacer direction="vertical" value={scale(10)} />
          <Text style={styles.approvalDescription}>
            Your documents successfully upload
          </Text>
          <Spacer direction="vertical" value={scale(20)} />
          <ActivityIndicator size="small" color="#F29D38" />
        </View>
      </SafeAreaView>
    );
  }

  const renderDocInput = (key: string, title: string) => (
    <View key={key} style={{ marginBottom: scale(15) }}>
      <UploadBtn title={title} onPress={() => pickDocument(key)} />
      {documents[key]?.uri && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => handleViewDocument(documents[key])}
          style={styles.documentBox}
        >
          <DocumentViewBtn
            title={documents[key].name}
            type={documents[key].type}
          />
        </TouchableOpacity>
      )}
      {error?.[key] && <Text style={styles.errorText}>{error[key][0]}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <CustomHeader title="Document Upload" backBtn={true} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.profileSection}>
          <Text style={styles.profileTitle}>Profile Picture</Text>
          <Spacer direction="vertical" value={scale(15)} />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={showImagePickerOptions}
            style={styles.uploadContainer}
            disabled={imageLoading}
          >
            {profileImage ? (
              <Image
                source={{ uri: profileImage }}
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.placeholderContainer}>
                <Ionicons
                  name="camera-outline"
                  size={scale(40)}
                  color={colors.primary}
                />
                <Text style={styles.placeholderText}>Upload Profile</Text>
              </View>
            )}

            <View style={styles.editIconContainer}>
              {imageLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="pencil" size={scale(16)} color="#fff" />
              )}
            </View>
          </TouchableOpacity>

          {profileImage && (
            <TouchableOpacity
              onPress={() => {
                setProfileImage(null);
                setProfileImageBase64(null);
              }}
              style={styles.removeButton}
            >
              <Text style={styles.removeButtonText}>Remove Photo</Text>
            </TouchableOpacity>
          )}
        </View>

        <Spacer direction="vertical" value={scale(10)} />
        <Text style={styles.title}>Licenses Upload</Text>
        <Spacer direction="vertical" value={scale(10)} />
        {renderDocInput("tlc_licence", "TLC License")}
        {renderDocInput("chauffeur_licence", "Chauffeur License")}

        <Spacer direction="vertical" value={scale(10)} />
        <Text style={styles.title}>Insurance Upload</Text>
        <Spacer direction="vertical" value={scale(15)} />
        {renderDocInput("insurance_document", "Insurance document")}

        <Spacer direction="vertical" value={scale(20)} />
        <Text style={styles.title}>Registration Upload</Text>
        <Spacer direction="vertical" value={scale(20)} />
        {renderDocInput("vehicle_registration", "Vehicle registration")}
        {renderDocInput("inspection_sticker", "Inspection sticker")}
        {renderDocInput("diamond_sticker", "Diamond sticker")}

        <Spacer direction="vertical" value={scale(20)} />
        {loading ? (
          <ActivityIndicator size="large" color="#F29D38" />
        ) : (
          <CustomButton
            btnType="bordered"
            title="Upload Document"
            onPress={uploadDocument}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const makeStyles = (
  width: number,
  height: number,
  scale: (n: number) => number,
) => {
  const avatarSize = scale(130);

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: "#000" },
    scrollContent: {
      paddingBottom: scale(20),
      paddingHorizontal: width * 0.05,
    },
    profileSection: { alignItems: "center", marginVertical: scale(20) },
    profileTitle: {
      color: "#F29D38",
      fontSize: scale(18),
      fontWeight: "600",
      alignSelf: "flex-start",
    },
    uploadContainer: {
      height: avatarSize,
      width: avatarSize,
      borderRadius: avatarSize / 2,
      borderWidth: 3,
      borderColor: colors.primary,
      backgroundColor: "#1A1A1A",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
    },
    profileImage: {
      height: "100%",
      width: "100%",
      borderRadius: avatarSize / 2,
    },
    placeholderContainer: {
      alignItems: "center",
      justifyContent: "center",
      padding: scale(10),
    },
    placeholderText: {
      color: colors.primary,
      fontSize: scale(12),
      marginTop: scale(6),
      textAlign: "center",
    },
    editIconContainer: {
      position: "absolute",
      bottom: 2,
      right: 2,
      backgroundColor: colors.primary,
      borderRadius: scale(18),
      height: scale(32),
      width: scale(32),
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "#000",
    },
    removeButton: {
      marginTop: scale(10),
      paddingVertical: scale(6),
      paddingHorizontal: scale(16),
      borderRadius: scale(20),
      backgroundColor: "#FF3B30",
    },
    removeButtonText: {
      color: "#fff",
      fontSize: scale(12),
      fontWeight: "500",
    },
    title: { color: "#F29D38", fontSize: scale(18), fontWeight: "600" },
    errorText: {
      color: "red",
      fontSize: scale(14),
      marginTop: scale(5),
      marginLeft: scale(5),
    },
    documentBox: { width: "100%", marginTop: scale(5) },
    approvalContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: width * 0.03,
    },
    approvalIcon: { fontSize: scale(70) },
    approvalTitle: {
      color: "#F29D38",
      fontSize: scale(24),
      fontWeight: "700",
      textAlign: "center",
    },
    approvalDescription: {
      color: "#A0A0A0",
      fontSize: scale(15),
      textAlign: "center",
      lineHeight: scale(22),
    },
  });
};

export default DocumentUpload;
