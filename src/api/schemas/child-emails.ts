import { z } from 'zod';
import { paginationSchema } from './common.js';

export const childEmailListQuerySchema = paginationSchema.extend({
  imapAccountId: z.uuid().optional(),
});

export const bulkAssignSchema = z.object({
  categoryId: z.uuid(),
  childEmailIds: z.array(z.uuid()).min(1),
});
