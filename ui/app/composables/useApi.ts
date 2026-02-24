import type { ApiResponse } from '~/types/api';

interface UseApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  params?: Record<string, string | number | boolean | undefined>;
}

export async function useApi<T>(path: string, options: UseApiOptions = {}): Promise<T> {
  const auth = useAuthStore();

  const response = await $fetch<ApiResponse<T>>(path, {
    method: options.method,
    body: options.body,
    headers: options.headers,
    params: options.params,
    credentials: 'include',
    onResponseError({ response }) {
      if (response.status === 401) {
        auth.clearSession();
        navigateTo('/login');
      }
      if (response.status === 403) {
        const { toast } = useAppToast();
        toast.error('You do not have permission to perform this action');
      }
    },
  });

  return response.data;
}
