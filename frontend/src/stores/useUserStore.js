import { create } from "zustand";
import axios from "../lib/axios";
import { toast } from "react-hot-toast";
import { getAuthToken, setAuthToken } from "../lib/authToken";

export const useUserStore = create((set) => ({
  user: null,
  loading: false,
  checkingAuth: true,

  signup: async ({ name, email, password, confirmPassword }) => {
    set({ loading: true });
    if (password !== confirmPassword) {
      set({ loading: false });
      return toast.error("Mật khẩu xác nhận không khớp");
    }
    try {
      const res = await axios.post("/auth/signup", { name, email, password });
      setAuthToken(res.data.accessToken);
      set({ user: res.data.user, loading: false });
    } catch (error) {
      set({ loading: false });
      toast.error(error.response?.data?.message || "Đã xảy ra lỗi");
    }
  },

  signIn: async (email, password) => {
    set({ loading: true });
    try {
      const res = await axios.post("/auth/login", { email, password });
      setAuthToken(res.data.accessToken);
      set({ user: res.data.user, loading: false });
    } catch (error) {
      set({ loading: false });
      toast.error(
        error.response?.data?.message || "Email hoặc mật khẩu không đúng",
      );
    }
  },

  login: async (email, password) => {
    return useUserStore.getState().signIn(email, password);
  },

  logout: async () => {
    try {
      await axios.post("/auth/logout");
    } catch {
      // Local logout still clears this tab if the API is temporarily unavailable.
    } finally {
      setAuthToken(null);
      set({ user: null });
    }
  },

  checkAuth: async () => {
    set({ checkingAuth: true });
    if (!getAuthToken()) {
      set({ checkingAuth: false, user: null });
      return;
    }
    try {
      const response = await axios.get("/auth/profile");
      set({ user: response.data, checkingAuth: false });
    } catch {
      set({ checkingAuth: false, user: null });
    }
  },

  refreshToken: async () => {
    try {
      const response = await axios.post("/auth/refresh-token", null, {
        _skipAuthRefresh: true,
      });
      setAuthToken(response.data.accessToken);
      return response.data.user;
    } catch (error) {
      setAuthToken(null);
      set({ user: null });
      throw error;
    }
  },
}));

let refreshPromise = null;

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !originalRequest?._skipAuthRefresh
    ) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = useUserStore
            .getState()
            .refreshToken()
            .finally(() => {
              refreshPromise = null;
            });
        }

        await refreshPromise;
        return axios(originalRequest);
      } catch (refreshError) {
        setAuthToken(null);
        useUserStore.setState({ user: null });
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);
