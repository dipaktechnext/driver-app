import CustomHeader from "@/component/customHeader";
import { InstructionCard } from "@/component/instructionCard";
import Spacer from "@/component/spacer";
import { moderateScale } from "@/utils/responsive";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TermsAndCondition = () => {
  return (
    <SafeAreaView style={styles.container}>
      <CustomHeader title="Terms & Condition" backBtn={true} />
      <Spacer direction="horizontal" value={10} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Before the Trip */}
        <InstructionCard
          title="Before the Trip"
          items={[
            "Arrive 15 minutes early.",
            "Keep the vehicle clean and ready.",
            "Check trip details.",
            "Wear professional attire.",
            "Keep your phone charged.",
          ]}
        />

        {/* At Pickup */}
        <InstructionCard
          title="At Pickup"
          items={[
            "Greet the passenger politely.",
            "Confirm the booking.",
            "Assist with luggage.",
            "Open doors when possible.",
            "Maintain a professional attitude.",
          ]}
        />

        {/* During the Trip */}
        <InstructionCard
          title="During the Trip"
          items={[
            "Drive safely and smoothly.",
            "Follow the best route.",
            "Keep the cabin comfortable.",
            "Respect passenger privacy.",
            "Avoid unnecessary conversations.",
          ]}
        />

        {/* Service Standards */}
        <InstructionCard
          title="Service Standards"
          items={[
            "Be punctual.",
            "Be courteous and respectful.",
            "Maintain confidentiality.",
            "No smoking, alcohol, or substance use.",
            "Report issues through the app.",
          ]}
        />

        {/* Trip Completion */}
        <InstructionCard
          title="Trip Completion"
          items={[
            "Check for forgotten belongings.",
            "Thank the passenger.",
            "End the trip in the app.",
            "Report any concerns.",
          ]}
        />

        {/* Safety First */}
        <InstructionCard
          title="Safety First"
          items={[
            "Prioritize passenger safety.",
            "Follow traffic laws.",
            "Report emergencies immediately.",
          ]}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

export default TermsAndCondition;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scrollContent: {
    paddingBottom: moderateScale(100),
    marginHorizontal: moderateScale(20),
    gap: moderateScale(15),
  },
});
