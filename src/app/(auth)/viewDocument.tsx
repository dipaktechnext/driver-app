// app/(auth)/viewDocument.tsx
import CustomHeader from "@/component/customHeader";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Pdf from "react-native-pdf";
import { SafeAreaView } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

const ViewDocument = () => {
  const { type, source } = useLocalSearchParams<{
    type: string;
    source: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [numberOfPages, setNumberOfPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  // Decode the URI (since we encoded it while sending)
  const decodedSource = source ? decodeURIComponent(source) : null;

  console.log("📄 Document Type:", type);
  console.log("📄 Document Source:", decodedSource);

  // Check if it's a PDF
  const isPDF = () => {
    if (type?.toLowerCase() === "pdf") return true;
    if (decodedSource?.toLowerCase().endsWith(".pdf")) return true;
    return false;
  };

  // Check if it's an image
  const isImage = () => {
    if (type?.toLowerCase() === "image") return true;
    const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"];
    return imageExtensions.some((ext) =>
      decodedSource?.toLowerCase().endsWith(ext),
    );
  };

  // Render Image
  const renderImage = () => {
    if (!decodedSource) {
      return (
        <View style={styles.centerFallback}>
          <Text style={styles.errorText}>No image source found</Text>
        </View>
      );
    }

    console.log("🖼️ Rendering Image from:", decodedSource);

    return (
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: decodedSource }}
          style={styles.image}
          resizeMode="contain"
          onLoadStart={() => setLoading(true)}
          onLoad={() => setLoading(false)}
          onError={(e) => {
            console.error("❌ Image load error:", e.nativeEvent);
            setError("Failed to load image");
            setLoading(false);
          }}
        />
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#F39E3A" />
            <Text style={styles.loadingText}>Loading image...</Text>
          </View>
        )}
      </View>
    );
  };

  // Render PDF using react-native-pdf
  const renderPDF = () => {
    if (!decodedSource) {
      return (
        <View style={styles.centerFallback}>
          <Text style={styles.errorText}>No PDF source found</Text>
        </View>
      );
    }

    console.log("📄 Rendering PDF from:", decodedSource);

    // react-native-pdf expects a plain path for local files (no "file://" on iOS),
    // but on Android it generally handles "file://" fine. Normalize just in case.
    let pdfUri = decodedSource;
    if (Platform.OS === "ios" && pdfUri.startsWith("file://")) {
      pdfUri = pdfUri.replace("file://", "");
    }

    const isRemote = /^https?:\/\//i.test(pdfUri);

    return (
      <View style={styles.pdfContainer}>
        <Pdf
          source={isRemote ? { uri: pdfUri, cache: true } : { uri: pdfUri }}
          style={styles.pdf}
          trustAllCerts={false}
          onLoadProgress={() => setLoading(true)}
          onLoadComplete={(numberOfPages_) => {
            setNumberOfPages(numberOfPages_);
            setLoading(false);
          }}
          onPageChanged={(page) => {
            setCurrentPage(page);
          }}
          onError={(err) => {
            console.error("❌ PDF load error:", err);
            setError("Failed to load PDF. Please try again.");
            setLoading(false);
          }}
          enablePaging={true}
          horizontal={false}
          spacing={4}
        />

        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#F39E3A" />
            <Text style={styles.loadingText}>Loading PDF...</Text>
          </View>
        )}

        {!loading && numberOfPages > 0 && (
          <View style={styles.pageIndicator}>
            <Text style={styles.pageIndicatorText}>
              {currentPage} / {numberOfPages}
            </Text>
          </View>
        )}
      </View>
    );
  };

  // Main render
  if (!decodedSource) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader backBtn={true} title="View Document" />
        <View style={styles.centerFallback}>
          <Text style={styles.errorText}>No document to display</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader backBtn={true} title="View Document" />
      <View style={styles.contentContainer}>
        {error ? (
          <View style={styles.centerFallback}>
            <Text style={styles.errorText}>{error}</Text>
            <Text
              style={styles.retryText}
              onPress={() => {
                setError(null);
                setLoading(true);
              }}
            >
              Tap to Retry
            </Text>
          </View>
        ) : isPDF() ? (
          renderPDF()
        ) : isImage() ? (
          renderImage()
        ) : (
          <View style={styles.centerFallback}>
            <Text style={styles.errorText}>Unsupported file type</Text>
            <Text style={styles.debugText}>Type: {type || "unknown"}</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

export default ViewDocument;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  contentContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  imageContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  pdfContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  pdf: {
    flex: 1,
    width: width,
    height: height,
    backgroundColor: "#000000",
  },
  centerFallback: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#000000",
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 16,
    textAlign: "center",
    fontWeight: "600",
  },
  debugText: {
    color: "#666666",
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
  retryText: {
    color: "#F39E3A",
    fontSize: 16,
    textAlign: "center",
    marginTop: 20,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  loadingText: {
    color: "#FFFFFF",
    marginTop: 12,
    fontSize: 14,
  },
  pageIndicator: {
    position: "absolute",
    bottom: 20,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pageIndicatorText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "500",
  },
});
