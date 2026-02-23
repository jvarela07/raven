import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  metadata: z
    .record(z.string(), z.unknown())
    .optional()
    .refine((val) => !val || JSON.stringify(val).length <= 16_384, {
      message: 'Metadata must not exceed 16KB when serialized',
    }),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).nullable().optional(),
  metadata: z
    .record(z.string(), z.unknown())
    .optional()
    .refine((val) => !val || JSON.stringify(val).length <= 16_384, {
      message: 'Metadata must not exceed 16KB when serialized',
    }),
});

export const categoryMembersSchema = z.object({
  childEmailIds: z.array(z.uuid()).min(1),
});
