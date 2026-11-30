import { create } from "zustand";

interface PermissionState {
   permissions: string[];
   admin: number;
   roleStatus: boolean;
   setPermissions: (permissions: string[]) => void;
   setAdmin: (status: number, roleStatus: boolean) => void;
}

const permissionProvider = create<PermissionState>((set) => ({
   permissions: [],
   admin: 0,
   roleStatus: false,
   setPermissions: (permissions: string[]) => set({ permissions }),
   setAdmin: (status: number, roleStatus: boolean) => set({ admin: status, roleStatus }),
}));

export default permissionProvider;
