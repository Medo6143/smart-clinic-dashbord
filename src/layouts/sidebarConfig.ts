import type { UserRole } from "@/domain/value-objects/UserRole";

export interface SidebarItem {
  path: string;
  label: string;
  icon: string;
  roles?: UserRole[];
}

export const sidebarConfig: SidebarItem[] = [
  // Super Admin
  {
    path: "/super-admin/dashboard",
    label: "nav.dashboard",
    icon: "dashboard",
    roles: ["superadmin"],
  },
  {
    path: "/super-admin/clinics",
    label: "nav.clinics",
    icon: "apartment",
    roles: ["superadmin"],
  },
  
  // Clinic Admin
  {
    path: "/clinic-admin/dashboard",
    label: "nav.dashboard",
    icon: "dashboard",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/appointments",
    label: "nav.appointments",
    icon: "calendar_today",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/patients",
    label: "nav.patients",
    icon: "group",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/messages",
    label: "nav.messages",
    icon: "mail",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/prescriptions",
    label: "nav.prescriptions",
    icon: "description",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/reports",
    label: "nav.reports",
    icon: "bar_chart",
    roles: ["admin"],
  },
  {
    path: "/clinic-admin/settings",
    label: "nav.settings",
    icon: "settings",
    roles: ["admin"],
  },
];

