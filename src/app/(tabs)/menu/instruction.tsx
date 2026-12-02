import CustomHeader from "@/component/customHeader";
import { InstructionCard } from "@/component/instructionCard";
import Spacer from "@/component/spacer";
import { moderateScale } from "@/utils/responsive";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const Instruction = () => {
  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Instructions" backBtn={true} />
      <Spacer direction="vertical" value={10} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <InstructionCard title="Pre-Trip Checklist" />
        <InstructionCard
          items={[
            "Seatbelt",
            "Fire extinguisher",
            "First aid",
            "TLC & DOT compliance",
          ]}
          title="Vehicle Safety"
        />
        <InstructionCard
          items={[
            "Water (Fuji)",
            "Tissues",
            "Sanitizer",
            "Chargers (USB-C, Lightning)",
          ]}
          title="Essentials"
        />
        <InstructionCard
          items={[
            "No personal calls/texts",
            "No arguments",
            "No politics/religion talk",
            "Maintain silence unless required",
          ]}
          title="Professional Behavior"
        />
        <InstructionCard
          items={[
            "Always take fastest route",
            "Follow dispatch instructions",
            "No client disagreement",
          ]}
          title="Trip Rules"
        />
        <InstructionCard
          items={[
            "Check car (nothing left)",
            "Upload receipts (toll/parking)",
            "No message to client",
          ]}
          title="After Trip Checklist"
        />
      </ScrollView>
    </SafeAreaView>
  );
};

export default Instruction;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scrollContent: {
    paddingBottom: moderateScale(100),
    marginHorizontal: moderateScale(20),
    gap: moderateScale(10),
  },
});
