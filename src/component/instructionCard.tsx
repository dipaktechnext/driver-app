import { moderateScale, responsiveFont } from "@/utils/responsive";
import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

interface InstructionlistProps {
  title: string;
  items?: string[];
}

 

export const InstructionCard: React.FC<InstructionlistProps> = ({
  items = [
    "360° car inspection",
    "Tire pressure check",
    "Lights working",
    "No dashboard warnings",
    "Fluids check",
  ],
  title,
}) => {
  return (
    <View style={styles.containerFrame}>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.listWrapper}>
        {items.map((task, index) => (
          <View key={index} style={styles.taskItemRow}>
            <View style={styles.arrowIconBoundary}>
              <Feather
                name="arrow-right"
                size={responsiveFont(16)}
                color="#000000"
              />
            </View>
            <Text style={styles.taskContentText}>{task}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  containerFrame: {
    backgroundColor: "#161616",
    borderRadius: moderateScale(18),
    padding: moderateScale(17),
    width: "100%",
  },
  headerTitle: {
    color: "#FFFFFF",
    fontSize: responsiveFont(16),
    fontWeight: "bold",
    marginBottom: moderateScale(20),
  },
  listWrapper: {
    gap: moderateScale(10),
  },
  taskItemRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  arrowIconBoundary: {
    backgroundColor: "#F29D38",
    width: moderateScale(24),
    height: moderateScale(16),
    borderRadius: moderateScale(6),
    justifyContent: "center",
    alignItems: "center",
    marginRight: moderateScale(10),
  },
  taskContentText: {
    color: "#FFFFFF",
    fontSize: responsiveFont(14),
    flex: 1,
    flexWrap: "wrap",
    fontWeight: "500",
  },
});
