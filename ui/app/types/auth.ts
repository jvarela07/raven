export const AdminRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  VIEWER: 'VIEWER',
} as const;

export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];

const ROLE_HIERARCHY: Record<AdminRole, number> = {
  [AdminRole.SUPER_ADMIN]: 100,
  [AdminRole.VIEWER]: 10,
};

export function hasMinimumRole(userRole: AdminRole, requiredRole: AdminRole): boolean {
  return (ROLE_HIERARCHY[userRole] ?? 0) >= (ROLE_HIERARCHY[requiredRole] ?? 0);
}

export interface AuthUser {
  id: string;
  username: string;
  role: AdminRole;
}
