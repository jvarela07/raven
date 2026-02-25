import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useRoutingRules } from '../useRoutingRules';

const mockToast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };
vi.stubGlobal('useAppToast', vi.fn(() => ({ toast: mockToast })));
vi.stubGlobal(
  'useAuthStore',
  vi.fn(() => ({ clearSession: vi.fn(), user: null, isAuthenticated: false })),
);

const mockUseApi = vi.fn();
vi.stubGlobal('useApi', mockUseApi);

describe('useRoutingRules', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUseApi.mockReset();
    mockToast.success.mockReset();
    mockToast.error.mockReset();
    mockToast.info.mockReset();
  });

  it('createRule calls POST and shows success toast', async () => {
    const mockRule = { id: 'rule-1', name: 'Test Rule' };
    mockUseApi.mockResolvedValueOnce(mockRule);

    const { createRule } = useRoutingRules();
    const result = await createRule({
      name: 'Test Rule',
      matchCriteria: {
        operator: 'AND',
        conditions: [{ field: 'SENDER', matchType: 'CONTAINS', value: 'test' }],
      },
      payloadTemplate: '{"subject": "{{subject}}"}',
      targetEndpoint: {
        url: 'https://example.com/webhook',
        method: 'POST',
        headers: {},
      },
    });

    expect(result).toEqual(mockRule);
    expect(mockUseApi).toHaveBeenCalledWith('/api/routing-rules', {
      method: 'POST',
      body: expect.objectContaining({ name: 'Test Rule' }),
    });
    expect(mockToast.success).toHaveBeenCalledWith('Routing rule created successfully');
  });

  it('updateRule calls PUT and shows success toast', async () => {
    const mockRule = { id: 'rule-1', name: 'Updated Rule' };
    mockUseApi.mockResolvedValueOnce(mockRule);

    const { updateRule } = useRoutingRules();
    const result = await updateRule('rule-1', { name: 'Updated Rule' });

    expect(result).toEqual(mockRule);
    expect(mockUseApi).toHaveBeenCalledWith('/api/routing-rules/rule-1', {
      method: 'PUT',
      body: { name: 'Updated Rule' },
    });
    expect(mockToast.success).toHaveBeenCalledWith('Routing rule updated successfully');
  });

  it('deleteRule calls DELETE and shows success toast', async () => {
    mockUseApi.mockResolvedValueOnce(undefined);

    const { deleteRule } = useRoutingRules();
    await deleteRule('rule-1');

    expect(mockUseApi).toHaveBeenCalledWith('/api/routing-rules/rule-1', { method: 'DELETE' });
    expect(mockToast.success).toHaveBeenCalledWith('Routing rule deleted');
  });

  it('testRule shows success toast when rule matches', async () => {
    mockUseApi.mockResolvedValueOnce({ matched: true });

    const { testRule } = useRoutingRules();
    const result = await testRule('rule-1', {
      subject: 'Test Subject',
      sender: 'test@example.com',
      recipients: ['recipient@example.com'],
    });

    expect(result).toEqual({ matched: true });
    expect(mockUseApi).toHaveBeenCalledWith('/api/routing-rules/rule-1/test', {
      method: 'POST',
      body: expect.objectContaining({ subject: 'Test Subject' }),
    });
    expect(mockToast.success).toHaveBeenCalledWith('Rule matched the sample email');
  });

  it('testRule shows info toast when rule does not match', async () => {
    mockUseApi.mockResolvedValueOnce({ matched: false });

    const { testRule } = useRoutingRules();
    const result = await testRule('rule-1', {
      subject: 'Test Subject',
      sender: 'test@example.com',
      recipients: ['recipient@example.com'],
    });

    expect(result).toEqual({ matched: false });
    expect(mockToast.info).toHaveBeenCalledWith('Rule did not match the sample email');
  });

  it('toggleActive calls PUT with isActive body', async () => {
    const mockRule = { id: 'rule-1', isActive: false };
    mockUseApi.mockResolvedValueOnce(mockRule);

    const { toggleActive } = useRoutingRules();
    await toggleActive('rule-1', false);

    expect(mockUseApi).toHaveBeenCalledWith('/api/routing-rules/rule-1', {
      method: 'PUT',
      body: { isActive: false },
    });
    expect(mockToast.success).toHaveBeenCalledWith('Routing rule deactivated');
  });

  it('sets loading state during mutations', async () => {
    let resolvePromise: (value: unknown) => void;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockUseApi.mockReturnValueOnce(promise);

    const { createRule, isCreating } = useRoutingRules();
    expect(isCreating.value).toBe(false);

    const createPromise = createRule({
      name: 'Test',
      matchCriteria: {
        operator: 'AND',
        conditions: [{ field: 'SENDER', matchType: 'CONTAINS', value: 'test' }],
      },
      payloadTemplate: '{}',
      targetEndpoint: {
        url: 'https://example.com/webhook',
        method: 'POST',
        headers: {},
      },
    });

    await Promise.resolve();
    expect(isCreating.value).toBe(true);

    resolvePromise!({ id: 'rule-1', name: 'Test' });
    await createPromise;

    expect(isCreating.value).toBe(false);
  });
});
