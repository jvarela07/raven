import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createAdminUserSchema = z.object({
  username: z.string().min(3).max(255).regex(/^[a-zA-Z0-9_.\-]+$/, 'Username must be alphanumeric with _.- allowed'),
  password: z.string().min(12, 'Password must be at least 12 characters').max(128),
  role: z.enum(['SUPER_ADMIN', 'VIEWER']),
});

export const updateAdminUserSchema = z.object({
  username: z.string().min(3).max(255).regex(/^[a-zA-Z0-9_.\-]+$/, 'Username must be alphanumeric with _.- allowed').optional(),
  role: z.enum(['SUPER_ADMIN', 'VIEWER']).optional(),
  isActive: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  newPassword: z.string().min(12, 'Password must be at least 12 characters').max(128),
});
