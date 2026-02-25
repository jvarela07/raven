<script setup lang="ts">
import type { ExternalEntityDto, CategoryAccessRow } from '~/types/external-entities';
import type { AccessStatus } from '~/types/external-entities';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Button } from '~/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { Switch } from '~/components/ui/switch';
import StatusBadge from '~/components/shared/StatusBadge.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Pencil, Trash2, Shield } from 'lucide-vue-next';
import { useTimeAgo } from '@vueuse/core';

const props = defineProps<{
  entity: ExternalEntityDto;
  categoryAccessRows: CategoryAccessRow[];
}>();

const emit = defineEmits<{
  'toggle-access': [categoryId: string, newStatus: AccessStatus];
  delete: [];
}>();

const createdTimeAgo = computed(() => useTimeAgo(new Date(props.entity.createdAt)).value);
const updatedTimeAgo = computed(() => useTimeAgo(new Date(props.entity.updatedAt)).value);

const releasedCount = computed(
  () => props.categoryAccessRows.filter((r) => r.status === 'RELEASED').length,
);

const totalCategories = computed(() => props.categoryAccessRows.length);

function formatAccessDate(isoString: string | null): string {
  if (!isoString) return '—';
  return useTimeAgo(new Date(isoString)).value;
}

function handleToggle(row: CategoryAccessRow) {
  const newStatus: AccessStatus = row.status === 'RELEASED' ? 'HELD' : 'RELEASED';
  emit('toggle-access', row.categoryId, newStatus);
}
</script>

<template>
  <div data-testid="entity-detail">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Entity Info -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg">Entity Information</CardTitle>
        </CardHeader>
        <CardContent class="space-y-3">
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Name</span>
            <span class="text-sm font-medium" data-testid="detail-name">{{ entity.name }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Status</span>
            <StatusBadge
              :status="entity.isActive ? 'active' : 'inactive'"
              :label="entity.isActive ? 'Active' : 'Inactive'"
            />
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Contact Info</span>
            <span class="text-sm font-medium" data-testid="detail-contact">{{ entity.contactInfo ?? '—' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Webhook URL</span>
            <span class="text-sm font-medium truncate max-w-[250px]" data-testid="detail-webhook">{{ entity.webhookUrl ?? '—' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Created</span>
            <span class="text-sm font-medium">{{ createdTimeAgo }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-sm text-muted-foreground">Updated</span>
            <span class="text-sm font-medium">{{ updatedTimeAgo }}</span>
          </div>
          <div class="pt-2 border-t">
            <p class="text-xs text-muted-foreground">
              API key was provided once at creation and cannot be retrieved or regenerated.
            </p>
          </div>
        </CardContent>
      </Card>

      <!-- Access Summary -->
      <Card>
        <CardHeader>
          <CardTitle class="text-lg flex items-center gap-2">
            <Shield class="h-5 w-5" />
            Access Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div class="text-center py-4" data-testid="access-summary">
            <p class="text-3xl font-bold text-foreground">
              {{ releasedCount }}
              <span class="text-lg font-normal text-muted-foreground">
                of {{ totalCategories }}
              </span>
            </p>
            <p class="text-sm text-muted-foreground mt-1">
              categories released
            </p>
          </div>
        </CardContent>
      </Card>
    </div>

    <!-- Category Access Matrix -->
    <Card class="mb-6">
      <CardHeader>
        <CardTitle class="text-lg">Category Access</CardTitle>
      </CardHeader>
      <CardContent>
        <div v-if="categoryAccessRows.length === 0" class="text-center py-6 text-sm text-muted-foreground">
          No categories have been created yet.
        </div>
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Changed</TableHead>
              <TableHead>Changed By</TableHead>
              <TableHead class="w-[80px]">Toggle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="row in categoryAccessRows"
              :key="row.categoryId"
              data-testid="category-access-row"
            >
              <TableCell class="font-medium">{{ row.categoryName }}</TableCell>
              <TableCell>
                <StatusBadge
                  :status="row.status === 'RELEASED' ? 'active' : 'inactive'"
                  :label="row.status === 'RELEASED' ? 'Released' : 'Held'"
                />
              </TableCell>
              <TableCell class="text-sm text-muted-foreground">
                {{ formatAccessDate(row.updatedAt) }}
              </TableCell>
              <TableCell class="text-sm text-muted-foreground">
                {{ row.updatedBy ?? '—' }}
              </TableCell>
              <TableCell>
                <RequireRole role="SUPER_ADMIN">
                  <Switch
                    :checked="row.status === 'RELEASED'"
                    data-testid="toggle-access-btn"
                    @update:checked="handleToggle(row)"
                  />
                </RequireRole>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <!-- Actions -->
    <RequireRole role="SUPER_ADMIN">
      <div class="flex flex-wrap gap-3">
        <NuxtLink :to="`/dashboard/external-entities/${entity.id}/edit`">
          <Button variant="outline" data-testid="edit-entity-btn">
            <Pencil class="h-4 w-4 mr-2" />
            Edit
          </Button>
        </NuxtLink>
        <Button
          variant="destructive"
          data-testid="delete-entity-btn"
          @click="emit('delete')"
        >
          <Trash2 class="h-4 w-4 mr-2" />
          Delete
        </Button>
      </div>
    </RequireRole>
  </div>
</template>
