import { z } from 'zod';

export const createImapAccountSchema = z.object({
  name: z.string().min(1).max(255),
  connectionConfig: z.object({
    host: z.string().min(1).max(255),
    port: z.coerce.number().int().min(1).max(65535),
    tls: z.boolean().default(true),
    username: z.string().min(1).max(255),
    password: z.string().min(1).max(1024),
    pollingStrategy: z.enum(['INTERVAL', 'IDLE']).default('INTERVAL'),
    pollingIntervalMs: z.coerce.number().int().min(10000).default(60000),
    fetchStrategy: z.enum(['UNSEEN', 'ALL']).default('UNSEEN'),
  }),
});

export const updateImapAccountSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  connectionConfig: z
    .object({
      host: z.string().min(1).max(255),
      port: z.coerce.number().int().min(1).max(65535),
      tls: z.boolean(),
      username: z.string().min(1).max(255),
      password: z.string().min(1).max(1024),
      pollingStrategy: z.enum(['INTERVAL', 'IDLE']),
      pollingIntervalMs: z.coerce.number().int().min(10000),
      fetchStrategy: z.enum(['UNSEEN', 'ALL']),
    })
    .partial()
    .optional(),
  isActive: z.boolean().optional(),
});
