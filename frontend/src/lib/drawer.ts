import { create } from 'zustand';

/** Status menu samping (hamburger). Jumlah notifikasi belum dibaca diisi oleh AppDrawer. */
interface DrawerState {
  open: boolean;
  unread: number;
  setOpen: (open: boolean) => void;
  setUnread: (n: number) => void;
}

export const useDrawer = create<DrawerState>((set) => ({
  open: false,
  unread: 0,
  setOpen: (open) => set({ open }),
  setUnread: (unread) => set({ unread }),
}));
