import CustomButton from "@/component/customButton";
import CustomHeader from "@/component/customHeader";
import Spacer from "@/component/spacer";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import apiClient from "@/services/api";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

// ---------- Responsive imports ----------
import { useUserStore } from "@/store/userStore";
import { moderateScale, responsiveFont } from "@/utils/responsive"; // <-- Tera utility file

const TripAction = () => {
  // --- Form States ---
  const [tollCharge, setTollCharge] = useState("");
  const [parkingCharge, setParkingCharge] = useState("");
  const [tollNotes, setTollNotes] = useState("");
  const [parkingNotes, setParkingNotes] = useState("");
  const [token, setToken] = useState(null);
  const [listofActiveTrip, setListOfActiveTrip] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submittingToll, setSubmittingToll] = useState(false);
  const [submittingParking, setSubmittingParking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // History States - Separate arrays for toll and parking
  const [tollHistoryData, setTollHistoryData] = useState([]);
  const [parkingHistoryData, setParkingHistoryData] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const insets = useSafeAreaInsets();

  // ✅ Only trips that are NOT completed should be selectable
  const availableTrips = listofActiveTrip.filter(
    (trip) => trip.status !== "completed",
  );

  const { getUser } = useUserStore();
  const user = getUser();

  useEffect(() => {
    getTripList();
  }, []);

  const getTripList = async () => {
    try {
      setLoading(true);

      const response = await apiClient.post(
        "bookings",
        {},
        {
          headers: {
            Authorization: `Bearer ${user?.userToken}`,
          },
        },
      );

      if (response) {
        console.log("Full Response:", response.data);

        let trips = [];
        if (response.data?.data?.data) {
          trips = response.data.data.data;
        } else if (response.data?.data) {
          trips = response.data.data;
        } else if (Array.isArray(response.data)) {
          trips = response.data;
        }

        console.log("Trips extracted:", trips);
        setListOfActiveTrip(trips);
      }
    } catch (error) {
      Alert.alert(
        "An Error Occurred",
        error?.response?.data?.message || "Failed to fetch trips",
      );
      console.error("Error fetching trips:", error);
    } finally {
      setLoading(false);
    }
  };

  const getTollParkingHistory = async (bookingId) => {
    try {
      setLoadingHistory(true);

      const headers = {
        Authorization: `Bearer ${user?.userToken}`,
        "Content-Type": "application/json",
      };

      try {
        const tollResponse = await apiClient.post(
          "toll-payments-get",
          {
            booking_id: bookingId,
            type: "toll",
          },
          { headers },
        );

        console.log("Toll History Response:", tollResponse.data);

        if (tollResponse.data?.success && tollResponse.data?.data) {
          const tollData = Array.isArray(tollResponse.data.data)
            ? tollResponse.data.data
            : [tollResponse.data.data];
          setTollHistoryData(tollData);
        } else {
          setTollHistoryData([]);
        }
      } catch (tollError) {
        console.error("Error fetching toll history:", tollError);
        setTollHistoryData([]);
      }

      try {
        const parkingResponse = await apiClient.post(
          "toll-payments-get",
          {
            booking_id: bookingId,
            type: "parking",
          },
          { headers },
        );

        console.log("Parking History Response:", parkingResponse.data);

        if (parkingResponse.data?.success && parkingResponse.data?.data) {
          const parkingData = Array.isArray(parkingResponse.data.data)
            ? parkingResponse.data.data
            : [parkingResponse.data.data];
          setParkingHistoryData(parkingData);
        } else {
          setParkingHistoryData([]);
        }
      } catch (parkingError) {
        console.error("Error fetching parking history:", parkingError);
        setParkingHistoryData([]);
      }
    } catch (error) {
      console.error("Error fetching history:", error);
      Alert.alert("Error", "Failed to fetch payment history");
      setTollHistoryData([]);
      setParkingHistoryData([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const deleteTollPayment = async (paymentId) => {
    try {
      Alert.alert(
        "Confirm Delete",
        "Are you sure you want to delete this Toll payment?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                const access_token = await AsyncStorage.getItem("access_token");
                if (!access_token) {
                  Alert.alert("Error", "Please login again");
                  return;
                }

                const response = await apiClient.delete("toll-payment-delete", {
                  headers: {
                    Authorization: `Bearer ${access_token}`,
                  },
                  data: {
                    payment_id: paymentId,
                  },
                });

                console.log("Delete Toll Response:", response.data);

                if (response.data?.success) {
                  ToastAndroid.show(
                    "Toll Payment Deleted Successfully",
                    ToastAndroid.LONG,
                  );
                  if (selectedTrip) {
                    await getTollParkingHistory(selectedTrip.id);
                  }
                } else {
                  Alert.alert(
                    "Error",
                    response.data?.message || "Failed to delete toll payment",
                  );
                }
              } catch (error) {
                console.error("Error deleting toll payment:", error);
                Alert.alert(
                  "Error",
                  error?.response?.data?.message ||
                    "Failed to delete toll payment",
                );
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error("Error in delete confirmation:", error);
    }
  };

  const deleteParkingPayment = async (paymentId) => {
    try {
      Alert.alert(
        "Confirm Delete",
        "Are you sure you want to delete this Parking payment?",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                const response = await apiClient.post(
                  "toll-payments-delete",
                  {
                    payment_id: paymentId,
                  },
                  {
                    headers: {
                      Authorization: `Bearer ${user?.userToken}`,
                      "Content-Type": "application/json",
                    },
                  },
                );

                console.log("Delete Parking Response:", response.data);

                if (response.data?.success) {
                  ToastAndroid.show(
                    "Parking payment deleted successfully",
                    ToastAndroid.SHORT,
                  );
                  if (selectedTrip) {
                    await getTollParkingHistory(selectedTrip.id);
                  }
                } else {
                  Alert.alert(
                    "Error",
                    response.data?.message ||
                      "Failed to delete parking payment",
                  );
                }
              } catch (error) {
                console.error("Error deleting parking payment:", error);
                Alert.alert(
                  "Error",
                  error?.response?.data?.message ||
                    "Failed to delete parking payment",
                );
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error("Error in delete confirmation:", error);
    }
  };

  const requestForToll = async () => {
    try {
      if (!selectedTrip) {
        Alert.alert("Error", "Please select a trip first");
        return;
      }

      if (!tollCharge || parseFloat(tollCharge) <= 0) {
        Alert.alert("Error", "Please enter a valid toll charge amount");
        return;
      }

      setSubmittingToll(true);

      const tollData = {
        type: "toll",
        amount: tollCharge,
        note: tollNotes || "Toll payment",
        booking_id: selectedTrip.id,
      };

      console.log("Sending toll payment:", tollData);

      const response = await apiClient.post("toll-payments", tollData, {
        headers: {
          Authorization: `Bearer ${user?.userToken}`,
          "Content-Type": "application/json",
        },
      });

      console.log("Toll Payment Response:", response.data);

      if (response.status === 200 || response.status === 201) {
        setTollCharge("");
        setTollNotes("");

        if (selectedTrip) {
          await getTollParkingHistory(selectedTrip.id);
        }

        Alert.alert("✅ Success", "Toll payment recorded successfully!");
      } else {
        Alert.alert(
          "⚠️ Error",
          response.data?.message || "Failed to record toll payment",
        );
      }
    } catch (error) {
      console.error("Error submitting toll payment:", error);

      if (error.message === "Network Error" || error.code === "ECONNABORTED") {
        Alert.alert(
          "📡 Network Error",
          "Please check your internet connection and try again.",
        );
      } else if (error.response) {
        const errorMessage =
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to submit toll payment";
        Alert.alert("❌ Error", errorMessage);
      } else {
        Alert.alert(
          "❌ Error",
          "An unexpected error occurred. Please try again.",
        );
      }
    } finally {
      setSubmittingToll(false);
    }
  };

  const requestForParking = async () => {
    try {
      if (!selectedTrip) {
        Alert.alert("Error", "Please select a trip first");
        return;
      }

      if (!parkingCharge || parseFloat(parkingCharge) <= 0) {
        Alert.alert("Error", "Please enter a valid parking charge amount");
        return;
      }

      setSubmittingParking(true);

      const parkingData = {
        type: "parking",
        amount: parkingCharge,
        note: parkingNotes || "Parking payment",
        booking_id: selectedTrip.id,
      };

      console.log("Sending parking payment:", parkingData);

      const response = await apiClient.post("toll-payments", parkingData, {
        headers: {
          Authorization: `Bearer ${user?.userToken}`,
          "Content-Type": "application/json",
        },
      });

      console.log("Parking Payment Response:", response.data);

      if (response.status === 200 || response.status === 201) {
        setParkingCharge("");
        setParkingNotes("");

        if (selectedTrip) {
          await getTollParkingHistory(selectedTrip.id);
        }

        ToastAndroid.show(
          "Parking payment recorded successfully",
          ToastAndroid.SHORT,
        );
      } else {
        Alert.alert(
          "⚠️ Error",
          response.data?.message || "Failed to record parking payment",
        );
      }
    } catch (error) {
      console.error("Error submitting parking payment:", error);

      if (error.message === "Network Error" || error.code === "ECONNABORTED") {
        Alert.alert(
          " Network Error",
          "Please check your internet connection and try again.",
        );
      } else if (error.response) {
        const errorMessage =
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to submit parking payment";
        Alert.alert(" Error", errorMessage);
      } else {
        Alert.alert(
          " Error",
          "An unexpected error occurred. Please try again.",
        );
      }
    } finally {
      setSubmittingParking(false);
    }
  };

  const handleTripSelect = (trip) => {
    setSelectedTrip(trip);
    setIsBottomSheetVisible(false);
    getTollParkingHistory(trip.id);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    if (selectedTrip) {
      await getTollParkingHistory(selectedTrip.id);
    }
    setRefreshing(false);
  };

  const renderTollHistoryItem = ({ item }) => (
    <View style={styles.historyCard}>
      <View style={styles.historyHeader}>
        <View style={[styles.historyTypeBadge, { backgroundColor: "#2A1A1A" }]}>
          <Ionicons
            name="ticket-outline"
            size={moderateScale(16)}
            color="#F29D38"
          />
          <Text style={styles.historyTypeText}>Toll</Text>
        </View>
        <View style={styles.historyStatusBadge}>
          <View
            style={[
              styles.statusDot,
              item.status === "paid"
                ? styles.statusPaid
                : item.status === "pending"
                  ? styles.statusPending
                  : styles.statusFailed,
            ]}
          />
          <Text style={styles.historyStatusText}>
            {item.status || "Pending"}
          </Text>
        </View>
      </View>

      <View style={styles.historyDetails}>
        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Amount:</Text>
          <Text style={styles.historyValue}>
            ₹{item.amount || item.price || "0"}
          </Text>
        </View>

        {item.note && (
          <View style={styles.historyRow}>
            <Text style={styles.historyLabel}>Note:</Text>
            <Text style={styles.historyValueNote}>{item.note}</Text>
          </View>
        )}

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>ID:</Text>
          <Text style={styles.historyValue}>#{item.id}</Text>
        </View>

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Booking:</Text>
          <Text style={styles.historyValue}>#{item.booking_id}</Text>
        </View>

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Created:</Text>
          <Text style={styles.historyValue}>
            {item.created_at
              ? new Date(item.created_at).toLocaleString()
              : "N/A"}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => deleteTollPayment(item.id)}
        activeOpacity={0.7}
      >
        <Ionicons
          name="trash-outline"
          size={moderateScale(18)}
          color="#FF4444"
        />
        <Text style={styles.deleteButtonText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );

  const renderParkingHistoryItem = ({ item }) => (
    <View style={styles.historyCard}>
      <View style={styles.historyHeader}>
        <View style={[styles.historyTypeBadge, { backgroundColor: "#1A2A1A" }]}>
          <Ionicons
            name="car-outline"
            size={moderateScale(16)}
            color="#4CAF50"
          />
          <Text style={styles.historyTypeText}>Parking</Text>
        </View>
        <View style={styles.historyStatusBadge}>
          <View
            style={[
              styles.statusDot,
              item.status === "paid"
                ? styles.statusPaid
                : item.status === "pending"
                  ? styles.statusPending
                  : styles.statusFailed,
            ]}
          />
          <Text style={styles.historyStatusText}>
            {item.status || "Pending"}
          </Text>
        </View>
      </View>

      <View style={styles.historyDetails}>
        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Amount:</Text>
          <Text style={styles.historyValue}>
            ₹{item.amount || item.price || "0"}
          </Text>
        </View>

        {item.note && (
          <View style={styles.historyRow}>
            <Text style={styles.historyLabel}>Note:</Text>
            <Text style={styles.historyValueNote}>{item.note}</Text>
          </View>
        )}

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>ID:</Text>
          <Text style={styles.historyValue}>#{item.id}</Text>
        </View>

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Booking:</Text>
          <Text style={styles.historyValue}>#{item.booking_id}</Text>
        </View>

        <View style={styles.historyRow}>
          <Text style={styles.historyLabel}>Created:</Text>
          <Text style={styles.historyValue}>
            {item.created_at
              ? new Date(item.created_at).toLocaleString()
              : "N/A"}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => deleteParkingPayment(item.id)}
        activeOpacity={0.7}
      >
        <Ionicons
          name="trash-outline"
          size={moderateScale(18)}
          color="#FF4444"
        />
        <Text style={styles.deleteButtonText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );

  const renderTripCard = ({ item }) => (
    <TouchableOpacity
      style={[
        styles.tripCard,
        selectedTrip?.id === item.id && styles.tripCardSelected,
      ]}
      onPress={() => handleTripSelect(item)}
      activeOpacity={0.7}
    >
      <View style={styles.tripCardHeader}>
        <View style={styles.tripIdBadge}>
          <Text style={styles.tripIdLabel}>ID:</Text>
          <Text style={styles.tripIdValue}>#{item.id || "N/A"}</Text>
        </View>
        <View
          style={[
            styles.tripStatusBadge,
            item.status === "active"
              ? styles.statusActive
              : item.status === "completed"
                ? styles.statusCompleted
                : styles.statusPending,
          ]}
        >
          <Text style={styles.tripStatusText}>{item.status || "Active"}</Text>
        </View>
      </View>

      <View style={styles.tripRouteContainer}>
        <View style={styles.routePoint}>
          <View style={styles.pickupDot} />
          <Text style={styles.routeLabel}>From:</Text>
          <Text style={styles.routeText} numberOfLines={1}>
            {item.from_location || "Not specified"}
          </Text>
        </View>

        <View style={styles.routeConnector} />

        <View style={styles.routePoint}>
          <View style={styles.destinationDot} />
          <Text style={styles.routeLabel}>To:</Text>
          <Text style={styles.routeText} numberOfLines={1}>
            {item.to_location || "Not specified"}
          </Text>
        </View>
      </View>

      {selectedTrip?.id === item.id && (
        <View style={styles.selectedCheckmark}>
          <Ionicons
            name="checkmark-circle"
            size={moderateScale(24)}
            color="#F29D38"
          />
        </View>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader title="Trip Action" backBtn={true} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#F29D38" />
          <Text style={styles.loadingText}>Loading trips...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (listofActiveTrip.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <CustomHeader title="Trip Action" backBtn={true} />
        <View style={styles.emptyContainer}>
          <Ionicons
            name="car-outline"
            size={moderateScale(60)}
            color="#333333"
          />
          <Text style={styles.emptyText}>No trips available</Text>
          <Text style={styles.emptySubText}>Please check back later</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Trip Action" backBtn={true} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#F29D38"
            />
          }
        >
          <TouchableOpacity
            style={[
              styles.selectTripButton,
              !selectedTrip && styles.selectTripButtonEmpty,
            ]}
            onPress={() => setIsBottomSheetVisible(true)}
            activeOpacity={0.7}
          >
            <View style={styles.selectTripContent}>
              <View style={styles.selectTripLeft}>
                <Ionicons
                  name="car-outline"
                  size={moderateScale(20)}
                  color={selectedTrip ? "#F29D38" : "#666666"}
                />
                <Text
                  style={[
                    styles.selectTripLabel,
                    !selectedTrip && styles.selectTripLabelEmpty,
                  ]}
                >
                  {selectedTrip ? "Trip Selected" : "Select Trip"}
                </Text>
              </View>
              <View style={styles.selectTripRight}>
                {selectedTrip && (
                  <Text style={styles.selectedTripId}>
                    #{selectedTrip.id || "N/A"}
                  </Text>
                )}
                <Ionicons
                  name="chevron-down"
                  size={moderateScale(20)}
                  color={selectedTrip ? "#FFFFFF" : "#666666"}
                />
              </View>
            </View>
          </TouchableOpacity>

          {selectedTrip ? (
            <View style={styles.selectedTripPreview}>
              <View style={styles.previewHeader}>
                <Text style={styles.previewTripId}>
                  Trip #{selectedTrip.id}
                </Text>
                <View
                  style={[
                    styles.miniStatusBadge,
                    selectedTrip.status === "active"
                      ? styles.statusActive
                      : selectedTrip.status === "completed"
                        ? styles.statusCompleted
                        : styles.statusPending,
                  ]}
                >
                  <Text style={styles.miniStatusText}>
                    {selectedTrip.status || "Active"}
                  </Text>
                </View>
              </View>
              <Text style={styles.previewRouteText}>
                {selectedTrip.from_location || "From"} →{" "}
                {selectedTrip.to_location || "To"}
              </Text>
            </View>
          ) : (
            <View style={styles.noTripSelectedMessage}>
              <Ionicons
                name="alert-circle-outline"
                size={moderateScale(20)}
                color="#FF4444"
              />
              <Text style={styles.noTripText}>
                Please select a trip to continue
              </Text>
            </View>
          )}

          <Spacer direction="vertical" value={moderateScale(10)} />

          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderWithIcon}>
              <Ionicons
                name="ticket-outline"
                size={moderateScale(22)}
                color="#F29D38"
              />
              <Text style={styles.sectionHeadingText}>Add Toll</Text>
            </View>

            <View style={styles.fieldActionRow}>
              <View style={styles.inputCardBody}>
                <TextInput
                  style={styles.textInputInstance}
                  placeholder="Enter Toll Amount"
                  placeholderTextColor="#666666"
                  keyboardType="numeric"
                  value={tollCharge}
                  onChangeText={setTollCharge}
                />
              </View>
              <TouchableOpacity
                style={styles.circularPlusButton}
                activeOpacity={0.7}
                onPress={() => {
                  if (!selectedTrip) {
                    Alert.alert("Error", "Please select a trip first");
                  }
                }}
              >
                <Ionicons name="add" size={moderateScale(24)} color="#F29D38" />
              </TouchableOpacity>
            </View>

            <View style={styles.notesContainer}>
              <TextInput
                style={styles.notesInput}
                placeholder="Add Toll Notes..."
                placeholderTextColor="#666666"
                value={tollNotes}
                onChangeText={setTollNotes}
              />
            </View>

            <CustomButton
              btnType="bordered"
              title={submittingToll ? "Submitting..." : "Request Toll"}
              onPress={requestForToll}
              disabled={submittingToll}
              style={styles.requestButton}
            />
          </View>

          <Spacer direction="vertical" value={moderateScale(15)} />

          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeaderWithIcon}>
              <Ionicons
                name="car-outline"
                size={moderateScale(22)}
                color="#4CAF50"
              />
              <Text style={styles.sectionHeadingText}>Add Parking</Text>
            </View>

            <View style={styles.fieldActionRow}>
              <View style={styles.inputCardBody}>
                <TextInput
                  style={styles.textInputInstance}
                  placeholder="Enter Parking Amount"
                  placeholderTextColor="#666666"
                  keyboardType="numeric"
                  value={parkingCharge}
                  onChangeText={setParkingCharge}
                />
              </View>
              <TouchableOpacity
                style={styles.circularPlusButton}
                activeOpacity={0.7}
                onPress={() => {
                  if (!selectedTrip) {
                    Alert.alert("Error", "Please select a trip first");
                  }
                }}
              >
                <Ionicons name="add" size={moderateScale(24)} color="#4CAF50" />
              </TouchableOpacity>
            </View>

            <View style={styles.notesContainer}>
              <TextInput
                style={styles.notesInput}
                placeholder="Add Parking Notes..."
                placeholderTextColor="#666666"
                value={parkingNotes}
                onChangeText={setParkingNotes}
              />
            </View>

            <CustomButton
              btnType="bordered"
              title={submittingParking ? "Submitting..." : "Request Parking"}
              onPress={requestForParking}
              style={styles.requestButton}
            />
          </View>

          <Spacer direction="vertical" value={moderateScale(15)} />

          <View style={styles.historySection}>
            <View style={styles.historySectionHeader}>
              <Ionicons
                name="time-outline"
                size={moderateScale(24)}
                color="#F29D38"
              />
              <Text style={styles.historySectionTitle}>Payment History</Text>
              {selectedTrip && (
                <Text style={styles.historyTripId}>
                  Trip #{selectedTrip.id}
                </Text>
              )}
            </View>

            {loadingHistory ? (
              <View style={styles.historyLoadingContainer}>
                <ActivityIndicator size="large" color="#F29D38" />
                <Text style={styles.historyLoadingText}>
                  Loading history...
                </Text>
              </View>
            ) : (
              <View>
                {tollHistoryData.length > 0 && (
                  <View>
                    <View style={styles.historySubHeader}>
                      <Ionicons
                        name="ticket-outline"
                        size={moderateScale(18)}
                        color="#F29D38"
                      />
                      <Text style={styles.historySubHeaderText}>
                        Toll Payments
                      </Text>
                      <Text style={styles.historyCount}>
                        ({tollHistoryData.length})
                      </Text>
                    </View>
                    {tollHistoryData.map((item) => (
                      <View key={`toll-${item.id}`}>
                        {renderTollHistoryItem({ item })}
                      </View>
                    ))}
                  </View>
                )}

                {parkingHistoryData.length > 0 && (
                  <View>
                    <View style={styles.historySubHeader}>
                      <Ionicons
                        name="car-outline"
                        size={moderateScale(18)}
                        color="#4CAF50"
                      />
                      <Text style={styles.historySubHeaderText}>
                        Parking Payments
                      </Text>
                      <Text style={styles.historyCount}>
                        ({parkingHistoryData.length})
                      </Text>
                    </View>
                    {parkingHistoryData.map((item) => (
                      <View key={`parking-${item.id}`}>
                        {renderParkingHistoryItem({ item })}
                      </View>
                    ))}
                  </View>
                )}

                {tollHistoryData.length === 0 &&
                  parkingHistoryData.length === 0 && (
                    <View style={styles.noHistoryContainer}>
                      <Ionicons
                        name="document-text-outline"
                        size={moderateScale(50)}
                        color="#333333"
                      />
                      <Text style={styles.noHistoryText}>
                        No payment history found
                      </Text>
                      <Text style={styles.noHistorySubText}>
                        {selectedTrip
                          ? "Add toll or parking charges to see them here"
                          : "Please select a trip to view history"}
                      </Text>
                    </View>
                  )}
              </View>
            )}
          </View>

          <Spacer direction="vertical" value={moderateScale(20)} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ✅ Bottom sheet now shows only non-completed trips */}
      <Modal
        visible={isBottomSheetVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsBottomSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsBottomSheetVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.bottomSheet,
              {
                paddingBottom:
                  insets.bottom > 0 ? insets.bottom : moderateScale(16),
              },
            ]}
          >
            <View style={styles.bottomSheetHandle} />

            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>
                Select Trip ({availableTrips.length})
              </Text>
              <TouchableOpacity
                onPress={() => setIsBottomSheetVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={moderateScale(24)}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            </View>

            {availableTrips.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons
                  name="car-outline"
                  size={moderateScale(50)}
                  color="#333333"
                />
                <Text style={styles.emptyText}>No active trips</Text>
                <Text style={styles.emptySubText}>
                  All trips have been completed
                </Text>
              </View>
            ) : (
              <FlatList
                data={availableTrips}
                keyExtractor={(item) =>
                  item.id?.toString() || Math.random().toString()
                }
                renderItem={renderTripCard}
                contentContainerStyle={styles.tripListContent}
                showsVerticalScrollIndicator={false}
                ItemSeparatorComponent={() => (
                  <View style={styles.tripSeparator} />
                )}
              />
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

export default TripAction;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: moderateScale(20),
    paddingTop: moderateScale(10),
    paddingBottom: moderateScale(80),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
  },
  loadingText: {
    color: "#FFFFFF",
    marginTop: moderateScale(16),
    fontSize: responsiveFont(16),
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
    paddingHorizontal: moderateScale(40),
  },
  emptyText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(20),
    fontWeight: "600",
    marginTop: moderateScale(16),
  },
  emptySubText: {
    color: "#666666",
    fontSize: responsiveFont(14),
    marginTop: moderateScale(8),
  },
  sectionContainer: {
    backgroundColor: "#0A0A0A",
    borderRadius: moderateScale(16),
    padding: moderateScale(16),
    borderWidth: 1,
    borderColor: "#1A1A1A",
  },
  sectionHeaderWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(12),
    gap: moderateScale(8),
  },
  sectionHeadingText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(18),
    fontWeight: "600",
  },
  notesContainer: {
    width: "100%",
    marginBottom: moderateScale(12),
  },
  notesInput: {
    width: "100%",
    height: moderateScale(45),
    backgroundColor: "#161616",
    borderRadius: moderateScale(12),
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(8),
    color: "#FFFFFF",
    fontSize: responsiveFont(14),
    borderWidth: 1,
    borderColor: "#222222",
  },
  requestButton: {
    marginTop: moderateScale(4),
  },
  selectTripButton: {
    width: "100%",
    backgroundColor: "#161616",
    borderRadius: moderateScale(28),
    borderWidth: 1,
    borderColor: "#222222",
    padding: moderateScale(16),
    marginBottom: moderateScale(8),
  },
  selectTripButtonEmpty: {
    borderColor: "#333333",
    backgroundColor: "#111111",
  },
  selectTripContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectTripLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(10),
  },
  selectTripLabel: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "500",
  },
  selectTripLabelEmpty: {
    color: "#666666",
  },
  selectTripRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  selectedTripId: {
    color: "#F29D38",
    fontSize: responsiveFont(14),
    fontWeight: "600",
  },
  selectedTripPreview: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    padding: moderateScale(12),
    marginBottom: moderateScale(12),
    borderLeftWidth: 3,
    borderLeftColor: "#F29D38",
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(4),
  },
  previewTripId: {
    color: "#888888",
    fontSize: responsiveFont(12),
  },
  miniStatusBadge: {
    paddingHorizontal: moderateScale(8),
    paddingVertical: moderateScale(2),
    borderRadius: moderateScale(8),
  },
  miniStatusText: {
    fontSize: responsiveFont(10),
    fontWeight: "500",
    textTransform: "capitalize",
    color: "#FFFFFF",
  },
  statusActive: {
    backgroundColor: "#1A3A1A",
  },
  statusCompleted: {
    backgroundColor: "#1A2A3A",
  },
  statusPending: {
    backgroundColor: "#3A2A1A",
  },
  previewRouteText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(14),
    fontWeight: "400",
  },
  noTripSelectedMessage: {
    backgroundColor: "#1A1A1A",
    borderRadius: moderateScale(12),
    padding: moderateScale(12),
    marginBottom: moderateScale(12),
    borderLeftWidth: 3,
    borderLeftColor: "#FF4444",
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  noTripText: {
    color: "#FF4444",
    fontSize: responsiveFont(14),
    fontWeight: "500",
    flex: 1,
  },
  fieldActionRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginBottom: moderateScale(14),
    gap: moderateScale(12),
  },
  inputCardBody: {
    flex: 1,
    height: moderateScale(58),
    backgroundColor: "#161616",
    borderRadius: moderateScale(28),
    paddingHorizontal: moderateScale(22),
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#222222",
  },
  textInputInstance: {
    height: "100%",
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "500",
  },
  circularPlusButton: {
    width: moderateScale(46),
    height: moderateScale(46),
    borderRadius: moderateScale(23),
    backgroundColor: "#161616",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#332211",
    borderStyle: "dashed",
  },
  historySection: {
    backgroundColor: "#0A0A0A",
    borderRadius: moderateScale(16),
    padding: moderateScale(16),
    borderWidth: 1,
    borderColor: "#1A1A1A",
    marginTop: moderateScale(5),
  },
  historySectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: moderateScale(16),
    gap: moderateScale(10),
  },
  historySectionTitle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(18),
    fontWeight: "600",
    flex: 1,
  },
  historyTripId: {
    color: "#F29D38",
    fontSize: responsiveFont(14),
    fontWeight: "500",
  },
  historySubHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: moderateScale(10),
    marginBottom: moderateScale(12),
    gap: moderateScale(8),
  },
  historySubHeaderText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "600",
  },
  historyCount: {
    color: "#666666",
    fontSize: responsiveFont(14),
  },
  historyLoadingContainer: {
    padding: moderateScale(20),
    alignItems: "center",
  },
  historyLoadingText: {
    color: "#666666",
    marginTop: moderateScale(8),
    fontSize: responsiveFont(14),
  },
  historyCard: {
    backgroundColor: "#161616",
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    marginBottom: moderateScale(12),
    borderWidth: 1,
    borderColor: "#222222",
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  historyTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(16),
  },
  historyTypeText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(13),
    fontWeight: "600",
    textTransform: "capitalize",
  },
  historyStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
    backgroundColor: "#1A1A1A",
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
  },
  statusDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
  },
  statusPaid: {
    backgroundColor: "#4CAF50",
  },
  statusPending: {
    backgroundColor: "#FFA726",
  },
  statusFailed: {
    backgroundColor: "#FF4444",
  },
  historyStatusText: {
    color: "#AAAAAA",
    fontSize: responsiveFont(11),
    fontWeight: "500",
    textTransform: "capitalize",
  },
  historyDetails: {
    gap: moderateScale(6),
    marginBottom: moderateScale(12),
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  historyLabel: {
    color: "#666666",
    fontSize: responsiveFont(13),
    minWidth: moderateScale(65),
  },
  historyValue: {
    color: "#FFFFFF",
    fontSize: responsiveFont(13),
  },
  historyValueNote: {
    color: "#FFFFFF",
    fontSize: responsiveFont(13),
    flex: 1,
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(6),
    paddingTop: moderateScale(12),
    borderTopWidth: 1,
    borderTopColor: "#222222",
  },
  deleteButtonText: {
    color: "#FF4444",
    fontSize: responsiveFont(14),
    fontWeight: "500",
  },
  noHistoryContainer: {
    alignItems: "center",
    padding: moderateScale(30),
    backgroundColor: "#161616",
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: "#222222",
  },
  noHistoryText: {
    color: "#666666",
    fontSize: responsiveFont(16),
    fontWeight: "500",
    marginTop: moderateScale(10),
  },
  noHistorySubText: {
    color: "#444444",
    fontSize: responsiveFont(13),
    marginTop: moderateScale(4),
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
    backgroundColor: "#1A1A1A",
    borderTopLeftRadius: moderateScale(24),
    borderTopRightRadius: moderateScale(24),
    paddingHorizontal: moderateScale(20),
    paddingTop: moderateScale(12),
    maxHeight: "85%",
  },
  bottomSheetHandle: {
    width: moderateScale(40),
    height: moderateScale(4),
    backgroundColor: "#333333",
    borderRadius: moderateScale(2),
    alignSelf: "center",
    marginBottom: moderateScale(12),
  },
  bottomSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(16),
  },
  bottomSheetTitle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(20),
    fontWeight: "600",
  },
  closeButton: {
    padding: moderateScale(4),
  },
  tripListContent: {
    paddingBottom: moderateScale(16),
  },
  tripSeparator: {
    height: 1,
    backgroundColor: "#222222",
    marginVertical: moderateScale(8),
  },
  bottomSheetFooter: {
    paddingVertical: moderateScale(16),
    borderTopWidth: 1,
    borderTopColor: "#222222",
  },
  tripCard: {
    backgroundColor: "#161616",
    borderRadius: moderateScale(16),
    padding: moderateScale(16),
    borderWidth: 1,
    borderColor: "#222222",
    position: "relative",
  },
  tripCardSelected: {
    borderColor: "#F29D38",
    backgroundColor: "#1A1A1A",
  },
  tripCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: moderateScale(12),
  },
  tripIdBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(6),
  },
  tripIdLabel: {
    color: "#888888",
    fontSize: responsiveFont(14),
    fontWeight: "500",
  },
  tripIdValue: {
    color: "#F29D38",
    fontSize: responsiveFont(16),
    fontWeight: "600",
  },
  tripStatusBadge: {
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
  },
  tripStatusText: {
    fontSize: responsiveFont(12),
    fontWeight: "500",
    textTransform: "capitalize",
    color: "#FFFFFF",
  },
  tripRouteContainer: {
    gap: moderateScale(6),
  },
  routePoint: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(8),
  },
  pickupDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: "#4CAF50",
  },
  destinationDot: {
    width: moderateScale(8),
    height: moderateScale(8),
    borderRadius: moderateScale(4),
    backgroundColor: "#FF4444",
  },
  routeConnector: {
    marginLeft: moderateScale(3),
    height: moderateScale(12),
    borderLeftWidth: 1,
    borderLeftColor: "#333333",
    borderStyle: "dashed",
  },
  routeLabel: {
    color: "#888888",
    fontSize: responsiveFont(13),
    fontWeight: "500",
    minWidth: moderateScale(35),
  },
  routeText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(14),
    fontWeight: "400",
    flex: 1,
  },
  selectedCheckmark: {
    position: "absolute",
    top: moderateScale(8),
    right: moderateScale(8),
  },
});
