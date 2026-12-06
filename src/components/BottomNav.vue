<script setup lang="ts">
import { CalendarRange, CheckCircle2, Gift, Settings } from "lucide-vue-next";
import type { AppTab } from "../types/models";

defineProps<{
  activeTab: AppTab;
}>();

const emit = defineEmits<{
  (e: "select", tab: AppTab): void;
}>();

const items: { id: AppTab; label: string; icon: typeof CheckCircle2 }[] = [
  { id: "today", label: "Hoy", icon: CheckCircle2 },
  { id: "rewards", label: "Tienda", icon: Gift },
  { id: "progress", label: "Progreso", icon: CalendarRange },
  { id: "settings", label: "Ajustes", icon: Settings },
];
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800/80 bg-zinc-950/90 backdrop-blur-lg safe-bottom"
    aria-label="Navegación principal"
  >
    <div class="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        class="flex flex-col items-center justify-center gap-1 rounded-xl pt-1 text-xs font-medium transition-colors"
        :class="
          activeTab === item.id
            ? 'text-emerald-400'
            : 'text-zinc-500 hover:text-zinc-300'
        "
        @click="emit('select', item.id)"
      >
        <component
          :is="item.icon"
          class="h-5 w-5 transition-transform"
          :class="activeTab === item.id ? 'scale-110' : ''"
        />
        <span>{{ item.label }}</span>
      </button>
    </div>
  </nav>
</template>
