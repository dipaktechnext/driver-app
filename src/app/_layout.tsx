// app/_layout.tsx
import { Stack } from "expo-router";
import NetworkProvider from "./context/networkContext";

export default function RootLayout() {
  return (
    <NetworkProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} /> 
        <Stack.Screen
          name="chatting"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="contactUs"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="documentViewer"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="resetPasswordSetting"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="tripAction"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="requestWithdrawal"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="transactionHistory"
          options={{ animation: "slide_from_right" }}
        />
        <Stack.Screen
          name="bankAccount"
          options={{ animation: "slide_from_right" }}
        />
      </Stack>
    </NetworkProvider>
  );
}
