import { Stack } from "expo-router";
import { StyleSheet } from "react-native";

const AuthLayout = () => {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgetPassword" />
      <Stack.Screen name="viewDocument" />
      <Stack.Screen name="otpPage" />
      <Stack.Screen name="documentUpload"/>
      <Stack.Screen name="documentStatus"/>
   
    </Stack>
  );
};

export default AuthLayout;

const styles = StyleSheet.create({});
