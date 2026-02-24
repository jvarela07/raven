<script setup lang="ts">
import { Menu, Sun, Moon, LogOut, User } from 'lucide-vue-next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';

const emit = defineEmits<{
  'toggle-mobile-sidebar': [];
}>();

const auth = useAuthStore();
const colorMode = useColorMode();

function toggleColorMode() {
  colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark';
}

async function handleLogout() {
  await auth.logout();
}
</script>

<template>
  <header
    data-testid="topbar"
    class="flex items-center justify-between h-16 px-4 border-b border-border bg-background"
  >
    <div class="flex items-center gap-4">
      <Button
        variant="ghost"
        size="icon"
        class="lg:hidden"
        data-testid="mobile-menu-toggle"
        @click="emit('toggle-mobile-sidebar')"
      >
        <Menu class="h-5 w-5" />
      </Button>

      <AppBreadcrumb />
    </div>

    <div class="flex items-center gap-2">
      <Button
        variant="ghost"
        size="icon"
        data-testid="dark-mode-toggle"
        @click="toggleColorMode"
      >
        <Sun v-if="colorMode.value === 'dark'" class="h-5 w-5" />
        <Moon v-else class="h-5 w-5" />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" class="flex items-center gap-2" data-testid="user-menu-trigger">
            <User class="h-4 w-4" />
            <span class="hidden sm:inline text-sm">{{ auth.username }}</span>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" class="w-56">
          <DropdownMenuLabel class="flex flex-col gap-1">
            <span>{{ auth.username }}</span>
            <Badge
              :variant="auth.isSuperAdmin ? 'default' : 'secondary'"
              class="w-fit text-xs"
            >
              {{ auth.user?.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Viewer' }}
            </Badge>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuItem data-testid="logout-button" @click="handleLogout">
            <LogOut class="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </header>
</template>
