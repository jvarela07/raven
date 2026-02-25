<script setup lang="ts">
import type { CategoryDto } from '~/types/categories';
import type { ChildEmailDto } from '~/types/emails';
import { useTimeAgo } from '@vueuse/core';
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
import StatusBadge from '~/components/shared/StatusBadge.vue';
import RequireRole from '~/components/shared/RequireRole.vue';
import { Pencil, Trash2, UserPlus, X, Tag } from 'lucide-vue-next';

const props = defineProps<{
  category: CategoryDto;
  members: ChildEmailDto[];
  availableChildEmails: ChildEmailDto[];
}>();

const emit = defineEmits<{
  'remove-member': [childEmailId: string];
  'add-members': [childEmailIds: string[]];
  delete: [];
}>();

const createdAgo = computed(() => useTimeAgo(new Date(props.category.createdAt)).value);
const updatedAgo = computed(() => useTimeAgo(new Date(props.category.updatedAt)).value);

const metadataEntries = computed(() => Object.entries(props.category.metadata ?? {}));
</script>

<template>
  <div class="space-y-6" data-testid="category-detail">
    <!-- Summary Card -->
    <Card>
      <CardHeader>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <Tag class="h-5 w-5 text-muted-foreground" />
            <CardTitle class="text-lg" data-testid="detail-name">{{ category.name }}</CardTitle>
          </div>
          <div class="flex items-center gap-2">
            <RequireRole role="SUPER_ADMIN">
              <NuxtLink :to="`/dashboard/categories/${category.id}/edit`">
                <Button variant="outline" size="sm" data-testid="edit-category-btn">
                  <Pencil class="h-4 w-4 mr-2" />
                  Edit
                </Button>
              </NuxtLink>
              <Button
                variant="outline"
                size="sm"
                class="text-destructive hover:text-destructive"
                data-testid="delete-category-btn"
                @click="emit('delete')"
              >
                <Trash2 class="h-4 w-4 mr-2" />
                Delete
              </Button>
            </RequireRole>
          </div>
        </div>
      </CardHeader>
      <CardContent class="space-y-4">
        <div v-if="category.description" data-testid="detail-description">
          <p class="text-sm font-medium text-muted-foreground mb-1">Description</p>
          <p>{{ category.description }}</p>
        </div>

        <div v-if="metadataEntries.length > 0">
          <p class="text-sm font-medium text-muted-foreground mb-2">Metadata</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div
              v-for="[key, value] in metadataEntries"
              :key="key"
              class="flex items-center gap-2 text-sm"
            >
              <span class="font-medium">{{ key }}:</span>
              <span class="text-muted-foreground">{{ value }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-4 text-xs text-muted-foreground">
          <span>Created {{ createdAgo }}</span>
          <span>Updated {{ updatedAgo }}</span>
        </div>
      </CardContent>
    </Card>

    <!-- Members -->
    <Card>
      <CardHeader>
        <div class="flex items-center justify-between">
          <CardTitle class="text-lg">
            Members ({{ members.length }})
          </CardTitle>
          <RequireRole role="SUPER_ADMIN">
            <Button
              size="sm"
              :disabled="availableChildEmails.length === 0"
              data-testid="add-members-btn"
              @click="emit('add-members', [])"
            >
              <UserPlus class="h-4 w-4 mr-2" />
              Add Members
            </Button>
          </RequireRole>
        </div>
      </CardHeader>
      <CardContent>
        <p v-if="members.length === 0" class="text-sm text-muted-foreground">
          No members in this category yet.
        </p>

        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>Address</TableHead>
              <TableHead>Display Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead class="w-[50px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="member in members"
              :key="member.id"
              data-testid="member-row"
            >
              <TableCell>
                <NuxtLink
                  :to="`/dashboard/child-emails/${member.id}`"
                  class="font-medium hover:underline"
                >
                  {{ member.address }}
                </NuxtLink>
              </TableCell>
              <TableCell class="text-sm text-muted-foreground">
                {{ member.displayName ?? '—' }}
              </TableCell>
              <TableCell>
                <StatusBadge
                  :status="member.isActive ? 'active' : 'inactive'"
                  :label="member.isActive ? 'Active' : 'Inactive'"
                />
              </TableCell>
              <TableCell>
                <RequireRole role="SUPER_ADMIN">
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid="remove-member-btn"
                    @click="emit('remove-member', member.id)"
                  >
                    <X class="h-4 w-4 text-muted-foreground hover:text-destructive" />
                  </Button>
                </RequireRole>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </div>
</template>
