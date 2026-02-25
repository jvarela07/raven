export interface AdminUserDto {
  readonly id: string;
  readonly username: string;
  readonly role: 'SUPER_ADMIN' | 'VIEWER';
  readonly isActive: boolean;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateAdminUserInput {
  username: string;
  password: string;
  role: 'SUPER_ADMIN' | 'VIEWER';
}

export interface UpdateAdminUserInput {
  username?: string;
  role?: 'SUPER_ADMIN' | 'VIEWER';
  isActive?: boolean;
}

export interface ChangePasswordInput {
  newPassword: string;
}
