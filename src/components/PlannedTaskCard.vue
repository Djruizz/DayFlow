<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, Edit3, Inbox, Trash2, Zap } from 'lucide-vue-next'
import { CATEGORY_META, type PlannedTask } from '../types/models'

const props = defineProps<{
  task: PlannedTask
}>()

const emit = defineEmits<{
  (e: 'move-today', taskId: string): void
  (e: 'move-later', taskId: string): void
  (e: 'edit', task: PlannedTask): void
  (e: 'delete', taskId: string): void
}>()

const catMeta = computed(() => CATEGORY_META[props.task.category])
</script>

<template>
  <div class="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5 transition-colors hover:border-zinc-700">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium leading-snug text-zinc-100">
          {{ task.title }}
        </p>

        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span
            class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
            :class="catMeta.badgeClass"
          >
            <span class="h-1.5 w-1.5 rounded-full" :class="catMeta.dotClass" />
            {{ catMeta.label }}
          </span>

          <span
            class="inline-flex items-center gap-0.5 rounded-full bg-zinc-800/90 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 tabular-nums"
          >
            <Zap class="h-3 w-3" />
            <template v-if="task.mode === 'focus'">
              +{{ task.focusXpPerSession }} XP/sesión
            </template>
            <template v-else> +{{ task.xpValue }} XP </template>
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          title="Editar tarea"
          class="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
          @click="emit('edit', task)"
        >
          <Edit3 class="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Eliminar tarea"
          class="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
          @click="emit('delete', task.id)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </div>
    </div>

    <div class="mt-2.5 flex items-center gap-2 border-t border-zinc-800/70 pt-2">
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
        @click="emit('move-today', task.id)"
      >
        <ArrowLeft class="h-3 w-3" />
        Adelantar a hoy
      </button>

      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition-colors hover:border-violet-500/40 hover:text-violet-300"
        @click="emit('move-later', task.id)"
      >
        <Inbox class="h-3 w-3" />
        Para después
      </button>
    </div>
  </div>
</template>
