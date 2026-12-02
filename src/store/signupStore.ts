// stores/signupStore.ts
import { create } from "zustand";

interface SignupData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
}

interface SignupStore {
  signupData: SignupData;
  setSignupData: (data: Partial<SignupData>) => void;
  getSignupData: () => SignupData;
  resetSignupData: () => void;
}

const initialSignupData: SignupData = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  phone: "",
};

export const useSignupStore = create<SignupStore>((set, get) => ({
  signupData: initialSignupData,

  setSignupData: (data) =>
    set((state) => ({
      signupData: { ...state.signupData, ...data },
    })),

  getSignupData: () => {
    return get().signupData;
  },

  resetSignupData: () => set({ signupData: initialSignupData }),
}));
