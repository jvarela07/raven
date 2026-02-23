import { z } from 'zod';
import { paginationSchema } from './common.js';

export const emailSearchQuerySchema = paginationSchema.extend({
  childEmailId: z.uuid().optional(),
  categoryId: z.uuid().optional(),
  imapAccountId: z.uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  keyword: z.string().max(500).optional(),
});
