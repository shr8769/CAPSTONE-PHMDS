export type Role = "patient" | "doctor" | "admin";

type Permission = 
  | "view:own-profile"
  | "view:own-consultations"
  | "view:assigned-consultations"
  | "view:patient-name"
  | "view:patient-age-gender"
  | "view:patient-phone"
  | "view:patient-vitals"
  | "view:patient-intake"
  | "view:all-consultations"
  | "view:all-patients"
  | "write:consultation-status"
  | "write:prescription"
  | "write:vitals"
  | "manage:doctors"
  | "manage:system";

const rolePermissions: Record<Role, Permission[]> = {
  patient: [
    "view:own-profile",
    "view:own-consultations",
    "view:patient-name",
    "view:patient-age-gender",
    "view:patient-vitals",
    "view:patient-intake",
  ],
  doctor: [
    "view:assigned-consultations",
    "view:patient-name",
    "view:patient-age-gender",
    "view:patient-vitals",
    "view:patient-intake",
    "write:consultation-status",
    "write:prescription",
    "write:vitals",
  ],
  admin: [
    "view:all-consultations",
    "view:all-patients",
    "view:patient-name",
    "view:patient-age-gender",
    "view:patient-phone",
    "view:patient-vitals",
    "view:patient-intake",
    "write:consultation-status",
    "manage:doctors",
    "manage:system",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return rolePermissions[role]?.includes(permission) ?? false;
}

export function maskPhone(phone: string): string {
  if (!phone || phone.length < 6) return phone;
  return phone.slice(0, 2) + "****" + phone.slice(-2);
}
