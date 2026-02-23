import { z } from 'zod';

export const createExternalEntitySchema = z.object({
  name: z.string().min(1).max(255),
  webhookUrl: z.url().optional(),
  contactInfo: z.string().max(500).optional(),
});

export const updateExternalEntitySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  webhookUrl: z.url().nullable().optional(),
  contactInfo: z.string().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const setCategoryAccessSchema = z.object({
  status: z.enum(['RELEASED', 'HELD']),
});

export const setCategoryAccessParamsSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid(),
});
