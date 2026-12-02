import { moderateScale } from "@/utils/responsive";
import { StyleSheet, View } from "react-native";

interface SpacerProps {
  direction: "horizontal" | "vertical";
  value: number;
}

const Spacer = ({ direction, value }: SpacerProps) => {
  const scaledValue = moderateScale(value);

  return (
    <View
      style={{
        height: direction === "vertical" ? scaledValue : 0,
        width: direction === "horizontal" ? scaledValue : 0,
      }}
    />
  );
};

export default Spacer;

const styles = StyleSheet.create({});
