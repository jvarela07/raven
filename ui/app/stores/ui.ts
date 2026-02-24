import { defineStore } from 'pinia';

export const useUiStore = defineStore('ui', () => {
  const sidebarCollapsed = ref(false);

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
  }

  function setSidebarCollapsed(collapsed: boolean) {
    sidebarCollapsed.value = collapsed;
  }

  return {
    sidebarCollapsed: readonly(sidebarCollapsed),
    toggleSidebar,
    setSidebarCollapsed,
  };
});
