import { z } from 'zod';
import { paginationSchema } from './common.js';

export const scopedEmailSearchSchema = paginationSchema.extend({
  childEmailId: z.uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  keyword: z.string().max(500).optional(),
});
