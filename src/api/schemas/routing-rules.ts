import { z } from 'zod';

const matchConditionSchema = z
  .object({
    field: z.enum(['SENDER', 'RECIPIENT', 'SUBJECT', 'BODY', 'HEADER']),
    matchType: z.enum(['EXACT', 'REGEX', 'CONTAINS']),
    value: z.string().min(1).max(10_000),
    headerName: z.string().max(255).optional(),
  })
  .refine(
    (data) => {
      if (data.matchType !== 'REGEX') return true;
      if (data.value.length > 1000) return false;
      if (/([+*?}]\s*\)[\s)]*[+*?{])/.test(data.value)) return false;
      try {
        new RegExp(data.value);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Invalid or potentially unsafe regex pattern', path: ['value'] },
  );

const matchCriteriaSchema = z.object({
  operator: z.enum(['AND', 'OR']),
  conditions: z.array(matchConditionSchema).min(1),
});

const targetEndpointSchema = z.object({
  url: z.url(),
  method: z.enum(['POST', 'PUT', 'PATCH']),
  headers: z.record(z.string().max(255), z.string().max(8192)).default({}),
  timeoutMs: z.coerce.number().int().min(1000).max(30000).default(5000),
  maxRetries: z.coerce.number().int().min(0).max(10).default(3),
});

export const createRoutingRuleSchema = z.object({
  name: z.string().min(1).max(255),
  matchCriteria: matchCriteriaSchema,
  payloadTemplate: z.string().min(1).max(65_536),
  targetEndpoint: targetEndpointSchema,
  priority: z.coerce.number().int().min(0).max(10_000).default(0),
  scopeImapAccountId: z.uuid().optional(),
  scopeCategoryId: z.uuid().optional(),
});

export const updateRoutingRuleSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  matchCriteria: matchCriteriaSchema.optional(),
  payloadTemplate: z.string().min(1).max(65_536).optional(),
  targetEndpoint: targetEndpointSchema.optional(),
  isActive: z.boolean().optional(),
  priority: z.coerce.number().int().min(0).max(10_000).optional(),
});

export const testRoutingRuleSchema = z.object({
  subject: z.string().max(998),
  sender: z.string().max(320),
  recipients: z.array(z.string().max(320)).max(100),
  bodyText: z.string().max(1_000_000).nullable().optional(),
  headers: z.record(z.string().max(255), z.string().max(8192)).optional(),
});
