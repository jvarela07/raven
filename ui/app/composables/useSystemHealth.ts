import type { HealthDetailedDto, PurgeResultDto } from '~/types/health';
import type { ImapAccountDto } from '~/types/imap-accounts';
import type { RoutingRuleDto } from '~/types/routing-rules';
import { formatTimeAgo, formatUptime } from '~/utils/formatDate';

export function useSystemHealth() {
  const { toast } = useAppToast();

  // ── Data fetching (lazy — all start immediately, none block navigation) ──

  const { data: healthDetailed, refresh: refreshHealth } = useAsyncData(
    'health-detailed',
    () => useApi<HealthDetailedDto>('/health/detailed'),
    { lazy: true },
  );

  const { data: imapAccounts, refresh: refreshImap } = useAsyncData(
    'health-imap',
    () => useApi<ImapAccountDto[]>('/api/imap-accounts'),
    { lazy: true },
  );

  const { data: routingRules, refresh: refreshRules } = useAsyncData(
    'health-rules',
    () => useApi<RoutingRuleDto[]>('/api/routing-rules'),
    { lazy: true },
  );

  // ── Refresh all ─────────────────────────────────────────────────

  async function refreshAll() {
    await Promise.all([refreshHealth(), refreshImap(), refreshRules()]);
  }

  // ── Overall status ──────────────────────────────────────────────

  const overallStatus = computed(() => {
    if (!healthDetailed.value) {
      return { label: 'Unknown', color: 'text-muted-foreground', dot: 'bg-muted-foreground' };
    }
    const dbOk = healthDetailed.value.database === 'ok';
    const allConnected = healthDetailed.value.imapAccounts.every(
      (a) => a.connectionState === 'CONNECTED',
    );

    if (dbOk && allConnected) {
      return { label: 'Healthy', color: 'text-green-600 dark:text-green-400', dot: 'bg-green-500' };
    }
    if (dbOk) {
      return { label: 'Degraded', color: 'text-yellow-600 dark:text-yellow-400', dot: 'bg-yellow-500' };
    }
    return { label: 'Unhealthy', color: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' };
  });

  // ── Derived stats ───────────────────────────────────────────────

  const uptimeFormatted = computed(() => {
    if (!healthDetailed.value) return '—';
    return formatUptime(healthDetailed.value.uptime);
  });

  const activePollerCount = computed(() => healthDetailed.value?.activePollers ?? 0);
  const totalAccountCount = computed(() => healthDetailed.value?.imapAccounts.length ?? 0);
  const retryingAccounts = computed(
    () => healthDetailed.value?.imapAccounts.filter((a) => a.connectionState === 'ERROR') ?? [],
  );
  const activeRulesCount = computed(
    () => routingRules.value?.filter((r) => r.isActive).length ?? 0,
  );

  // ── Service health rows ─────────────────────────────────────────

  const serviceRows = computed(() => {
    const dbStatus = healthDetailed.value?.database === 'ok' ? 'Connected' : 'Degraded';
    const dbDot = healthDetailed.value?.database === 'ok' ? 'bg-green-500' : 'bg-red-500';
    const dbColor = healthDetailed.value?.database === 'ok'
      ? 'text-green-600 dark:text-green-400'
      : 'text-red-600 dark:text-red-400';

    return [
      {
        name: 'Database (PostgreSQL)',
        status: dbStatus,
        dot: dbDot,
        statusColor: dbColor,
      },
      {
        name: 'Email Ingestion Pipeline',
        status: `Running — ${activePollerCount.value} active pollers`,
        dot: activePollerCount.value > 0 ? 'bg-green-500' : 'bg-red-500',
        statusColor: activePollerCount.value > 0
          ? 'text-green-600 dark:text-green-400'
          : 'text-red-600 dark:text-red-400',
      },
      {
        name: 'Routing Rules Engine',
        status: `${activeRulesCount.value} rules active`,
        dot: 'bg-green-500',
        statusColor: 'text-green-600 dark:text-green-400',
      },
      {
        name: 'Scheduler Service',
        status: 'Running',
        dot: 'bg-green-500',
        statusColor: 'text-green-600 dark:text-green-400',
      },
      {
        name: 'Session Manager',
        status: 'Active',
        dot: 'bg-green-500',
        statusColor: 'text-green-600 dark:text-green-400',
      },
    ];
  });

  // ── IMAP health helpers ─────────────────────────────────────────

  function getImapDot(account: { connectionState: string; consecutiveErrors: number }): string {
    if (account.connectionState === 'CONNECTED') return 'bg-green-500';
    if (account.connectionState === 'ERROR' && account.consecutiveErrors < 5) return 'bg-yellow-500';
    return 'bg-red-500';
  }

  function getImapStatusText(account: {
    connectionState: string;
    consecutiveErrors: number;
    lastSuccessfulPoll: string | null;
    lastError: string | null;
  }): string {
    if (account.connectionState === 'CONNECTED') {
      const pollText = account.lastSuccessfulPoll
        ? `Last poll: ${formatTimeAgo(account.lastSuccessfulPoll)}`
        : 'Never polled';
      return `${pollText} — ${account.consecutiveErrors} errors`;
    }
    if (account.connectionState === 'ERROR') {
      const errorDetail = account.lastError ? ` (${account.lastError})` : '';
      return `Retrying — ${account.consecutiveErrors} consecutive errors${errorDetail}`;
    }
    return 'Disconnected';
  }

  function getImapStatusColor(account: { connectionState: string }): string {
    if (account.connectionState === 'CONNECTED') return 'text-muted-foreground';
    if (account.connectionState === 'ERROR') return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  }

  // ── Purge functionality ─────────────────────────────────────────

  const isPurging = ref(false);

  async function triggerPurge(): Promise<PurgeResultDto> {
    isPurging.value = true;
    try {
      const result = await useApi<PurgeResultDto>('/api/retention/purge', {
        method: 'POST',
      });
      const summary =
        result.totalDeleted > 0
          ? `Purged ${result.totalDeleted} emails across ${result.accountResults.length} accounts`
          : 'No expired emails to purge';
      toast.success(summary);
      return result;
    } catch (error) {
      toast.error('Failed to run retention purge');
      throw error;
    } finally {
      isPurging.value = false;
    }
  }

  // ── Return ──────────────────────────────────────────────────────

  return {
    // Raw data
    healthDetailed: readonly(healthDetailed),
    imapAccounts: readonly(imapAccounts),
    routingRules: readonly(routingRules),

    // Status
    overallStatus,
    uptimeFormatted,
    activePollerCount,
    totalAccountCount,
    retryingAccounts,
    activeRulesCount,
    serviceRows,

    // IMAP helpers
    getImapDot,
    getImapStatusText,
    getImapStatusColor,

    // Purge
    isPurging: readonly(isPurging),
    triggerPurge,

    // Actions
    refreshAll,
  };
}
