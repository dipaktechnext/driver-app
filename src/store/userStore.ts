// stores/userStore.ts
import { create } from "zustand";

interface UserDetails {
  userId: string;
  userName: string;
  userProfilePic: string;
  userEmail: string;
  userPhone: string;
  userToken: string;
  isAuthenticated: boolean;
}

interface UserStore {
  user: UserDetails;
  setUser: (data: Partial<UserDetails>) => void;
  getUser: () => UserDetails;
  clearUser: () => void;
}

const initialUser: UserDetails = {
  userId: "",
  userName: "",
  userProfilePic: "",
  userEmail: "",
  userPhone: "",
  userToken: "",
  isAuthenticated: false,
};

export const useUserStore = create<UserStore>((set, get) => ({
  user: initialUser,

  setUser: (data) =>
    set((state) => ({
      user: { ...state.user, ...data, isAuthenticated: true },
    })),

  getUser: () => {
    return get().user;
  },

  clearUser: () => set({ user: initialUser }),
}));
