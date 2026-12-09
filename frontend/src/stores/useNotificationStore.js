import { create } from "zustand";
import axios from "../lib/axios";
import toast from "react-hot-toast";
export const useNotificationStore = create((set) => ({
  notifications: [],
  unread: 0,
  loading: false,
  fetchNotifications: async () => {
    set({ loading: true });
    try {
      const { data } = await axios.get("/notifications");
      set({
        notifications: data.notifications || [],
        unread: data.unread || 0,
      });
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể tải thông báo");
    } finally {
      set({ loading: false });
    }
  },
  markRead: async (id) => {
    try {
      await axios.patch(`/notifications/${id}/read`);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n._id === id ? { ...n, read: true } : n,
        ),
        unread: Math.max(
          0,
          state.unread -
            (state.notifications.find((n) => n._id === id && !n.read) ? 1 : 0),
        ),
      }));
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Không thể cập nhật thông báo",
      );
    }
  },
  markAllRead: async () => {
    try {
      await axios.patch("/notifications/read-all");
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
        unread: 0,
      }));
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Không thể cập nhật thông báo",
      );
    }
  },
}));
