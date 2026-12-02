import { colors } from "@/constant/color";
import { photos } from "@/constant/img";
import { Tabs } from "expo-router";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";

const TabsLayout = () => {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarInactiveTintColor: "#000000",
        tabBarActiveTintColor: "#000000",
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
        tabBarButton: (props) => (
          <TouchableOpacity {...props} activeOpacity={1} />
        ),
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ focused, size }) => (
            <View
              style={[
                styles.tripsIconContainer,
                focused && styles.tripsIconActive,
              ]}
            >
              <Image
                source={photos.home}
                // FIX: Active hone par icon white ho jayega taaki orange par acche se dikhe
                tintColor={focused ? "#ffffff" : "#000000"}
                style={{ width: size * 1.1, height: size * 1.1 }}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="tips"
        options={{
          title: "Trips",
          tabBarIcon: ({ focused, size }) => (
            <View
              style={[
                styles.tripsIconContainer,
                focused && styles.tripsIconActive,
              ]}
            >
              <Image
                source={photos.hatchBack}
                // FIX: Active hone par icon white
                tintColor={focused ? "#ffffff" : "#000000"}
                style={{ width: size * 1.1, height: size * 1.1 }}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="earning"
        options={{
          title: "Earnings",
          tabBarIcon: ({ focused, size }) => (
            <View
              style={[
                styles.tripsIconContainer,
                focused && styles.tripsIconActive,
              ]}
            >
              <Image
                source={photos.earning}
                // FIX: Active hone par icon white
                tintColor={focused ? "#ffffff" : "#000000"}
                style={{ width: size * 1.1, height: size * 1.1 }}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="menu"
        options={{
          title: "Menu",
          tabBarIcon: ({ focused, size }) => (
            <View
              style={[
                styles.tripsIconContainer,
                focused && styles.tripsIconActive,
              ]}
            >
              <Image
                source={photos.user}
                // FIX: Active hone par icon white
                tintColor={focused ? "#ffffff" : "#000000"}
                style={{ width: size * 1.1, height: size * 1.1 }}
                resizeMode="contain"
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
};

export default TabsLayout;

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 0,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
  },
  tripsIconContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  tripsIconActive: {
    backgroundColor: colors.primary || "#F39E3A",
    transform: [{ translateY: -10 }],
    elevation: 5,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
});
