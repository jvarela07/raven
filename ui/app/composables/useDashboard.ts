import type { HealthReadyDto } from '~/types/health';
import type { ImapAccountDto } from '~/types/imap-accounts';
import type { IngestedEmailDto } from '~/types/emails';
import type { RoutingRuleDto } from '~/types/routing-rules';
import type { ExternalEntityDto } from '~/types/external-entities';
import { formatTimeAgo } from '~/utils/formatDate';

export function useDashboard() {
  // ── Data fetching (lazy — all start immediately, none block navigation) ──

  const { data: healthReady } = useAsyncData('dashboard-health', () =>
    useApi<HealthReadyDto>('/health/ready'),
    { lazy: true },
  );
  const { data: imapAccounts } = useAsyncData('dashboard-imap', () =>
    useApi<ImapAccountDto[]>('/api/imap-accounts'),
    { lazy: true },
  );
  const { data: recentEmails, refresh: refreshEmails } = useAsyncData('dashboard-emails', () =>
    useApi<IngestedEmailDto[]>('/api/emails', { params: { limit: 5, offset: 0 } }),
    { lazy: true },
  );
  const { data: routingRules } = useAsyncData('dashboard-rules', () =>
    useApi<RoutingRuleDto[]>('/api/routing-rules'),
    { lazy: true },
  );
  const { data: externalEntities } = useAsyncData('dashboard-entities', () =>
    useApi<ExternalEntityDto[]>('/api/external-entities'),
    { lazy: true },
  );

  // ── Auto-refresh ────────────────────────────────────────────────

  let refreshInterval: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    refreshInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshEmails();
      }
    }, 30_000);
  });

  onUnmounted(() => {
    if (refreshInterval) {
      clearInterval(refreshInterval);
    }
  });

  // ── Health status ───────────────────────────────────────────────

  const healthLabel = computed(() => {
    if (!healthReady.value) return 'Unknown';
    return healthReady.value.ready ? 'All Systems Healthy' : 'Degraded';
  });

  const healthColor = computed(() => {
    if (!healthReady.value) return 'text-muted-foreground';
    return healthReady.value.ready
      ? 'text-green-600 dark:text-green-400'
      : 'text-yellow-600 dark:text-yellow-400';
  });

  const healthDotColor = computed(() => {
    if (!healthReady.value) return 'bg-muted-foreground';
    return healthReady.value.ready ? 'bg-green-500' : 'bg-yellow-500';
  });

  // ── Stat card values ────────────────────────────────────────────

  const activeRulesCount = computed(() =>
    routingRules.value?.filter((r) => r.isActive).length ?? 0,
  );

  const totalEntities = computed(() => externalEntities.value?.length ?? 0);

  const activeEntities = computed(() =>
    externalEntities.value?.filter((e) => e.isActive).length ?? 0,
  );

  const inactiveEntities = computed(() => totalEntities.value - activeEntities.value);

  const emailCount = computed(() => recentEmails.value?.length ?? 0);

  // Dead letter count — currently no dedicated API, defaults to 0
  const deadLetterCount = computed(() => 0);

  // ── IMAP account helpers ────────────────────────────────────────

  function getAccountHealthDot(account: ImapAccountDto): string {
    if (account.health.connectionState === 'CONNECTED') return 'bg-green-500';
    if (account.health.connectionState === 'ERROR' && account.health.consecutiveErrors < 5)
      return 'bg-yellow-500';
    return 'bg-red-500';
  }

  function getAccountStatusText(account: ImapAccountDto): string | null {
    if (account.health.connectionState === 'CONNECTED' && account.health.lastSuccessfulPoll) {
      return null; // Template will show formatted poll time
    }
    if (account.health.connectionState === 'ERROR') {
      return `Retrying — ${account.health.consecutiveErrors} consecutive errors`;
    }
    if (account.health.connectionState === 'DISCONNECTED') {
      return 'Disconnected';
    }
    return null;
  }

  function formatPollTime(isoString: string | null): string {
    if (!isoString) return 'Never polled';
    return `Polled ${formatTimeAgo(isoString)}`;
  }

  function formatEmailTime(isoString: string): string {
    return formatTimeAgo(isoString);
  }

  function getEmailRecipient(email: IngestedEmailDto): string {
    return email.recipients.length > 0 ? email.recipients[0] : 'unknown';
  }

  // ── Return ──────────────────────────────────────────────────────

  return {
    // Raw data
    imapAccounts: readonly(imapAccounts),
    recentEmails: readonly(recentEmails),
    routingRules: readonly(routingRules),

    // Health status
    healthLabel,
    healthColor,
    healthDotColor,

    // Stat cards
    activeRulesCount,
    totalEntities,
    activeEntities,
    inactiveEntities,
    emailCount,
    deadLetterCount,

    // Helpers
    getAccountHealthDot,
    getAccountStatusText,
    formatPollTime,
    formatEmailTime,
    getEmailRecipient,
  };
}
