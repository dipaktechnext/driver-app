import { Stack } from "expo-router";
import { StyleSheet } from "react-native";

const MenuLayout = () => {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />

      <Stack.Screen name="document" />
      <Stack.Screen name="instruction" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="termsCondition" />
      <Stack.Screen name="taxinfo" />

      <Stack.Screen name="history" />
    </Stack>
  );
};

export default MenuLayout;

const styles = StyleSheet.create({});
