import CustomHeader from "@/component/customHeader";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const DocumentViewer = () => {
  const params = useLocalSearchParams<{
    source: string;
    type: string;
    title: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Get single values from params
  const source = Array.isArray(params.source)
    ? params.source[0]
    : params.source;
  const type = Array.isArray(params.type) ? params.type[0] : params.type;
  const title = Array.isArray(params.title)
    ? params.title[0]
    : params.title || "Document";

  // Validate source
  if (!source) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader backBtn={true} title="Error" />
        <View style={styles.centerFallback}>
          <Text style={styles.errorText}>No document source found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderPDF = () => {
    // Google Docs viewer - Best for remote PDFs
    const pdfUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(source)}`;

    return (
      <WebView
        source={{ uri: pdfUrl }}
        style={styles.webview}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setError("Failed to load PDF");
          setLoading(false);
        }}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#F39E3A" />
            <Text style={styles.loadingText}>Loading PDF...</Text>
          </View>
        )}
      />
    );
  };

  const renderImage = () => {
    return (
      <WebView
        source={{ uri: source }}
        style={styles.webview}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setError("Failed to load image");
          setLoading(false);
        }}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#F39E3A" />
            <Text style={styles.loadingText}>Loading image...</Text>
          </View>
        )}
      />
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader backBtn={true} title={title} />

      <View style={styles.contentContainer}>
        {error ? (
          <View style={styles.centerFallback}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : type === "pdf" ? (
          renderPDF()
        ) : (
          renderImage()
        )}
      </View>
    </SafeAreaView>
  );
};

export default DocumentViewer;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  contentContainer: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: "#000000",
  },
  centerFallback: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    color: "#FF3B30",
    fontSize: 16,
    textAlign: "center",
  },
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
  },
  loadingText: {
    color: "#FFFFFF",
    marginTop: 12,
    fontSize: 14,
  },
});
