<script setup lang="ts">
import { computed } from 'vue'
import { CalendarPlus, Check, Inbox, Shield, Timer, Trash2, Zap } from 'lucide-vue-next'
import { CATEGORY_META, type DailyTask } from '../types/models'
import { isTaskSatisfied } from '../core/gamification'

const props = defineProps<{
  task: DailyTask
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle', taskId: string): void
  (e: 'focus', taskId: string): void
  (e: 'delete', taskId: string): void
  (e: 'move-tomorrow', taskId: string): void
  (e: 'move-later', taskId: string): void
}>()

const satisfied = computed(() => isTaskSatisfied(props.task))
const catMeta = computed(() => CATEGORY_META[props.task.category])
</script>

<template>
  <div
    class="group relative rounded-2xl border p-3.5 transition-all"
    :class="
      satisfied
        ? 'border-emerald-500/25 bg-emerald-950/20'
        : 'border-zinc-800/90 bg-zinc-900/70 hover:border-zinc-700'
    "
  >
    <div class="flex items-center gap-3">
      <!-- Quick check button -->
      <button
        type="button"
        :disabled="disabled"
        :aria-label="task.completed ? 'Desmarcar tarea' : 'Completar tarea'"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90"
        :class="
          satisfied
            ? 'border-emerald-400 bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/30'
            : 'border-zinc-600 bg-zinc-950 text-transparent hover:border-emerald-400/70'
        "
        @click="emit('toggle', task.id)"
      >
        <Check class="h-4 w-4 stroke-[3]" />
      </button>

      <!-- Main info -->
      <div class="min-w-0 flex-1">
        <div class="flex items-start justify-between gap-2">
          <p
            class="text-sm font-medium leading-snug transition-colors"
            :class="satisfied ? 'text-zinc-400 line-through' : 'text-zinc-100'"
          >
            {{ task.title }}
          </p>
        </div>

        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span
            class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
            :class="catMeta.badgeClass"
          >
            <span class="h-1.5 w-1.5 rounded-full" :class="catMeta.dotClass" />
            {{ catMeta.label }}
          </span>

          <span
            v-if="task.isEssential"
            class="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300"
          >
            <Shield class="h-3 w-3" />
            Esencial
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

          <span
            v-if="task.focusSessions > 0 || task.focusMinutes > 0"
            class="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 tabular-nums"
          >
            {{ task.focusSessions }} ses. · {{ task.focusMinutes }}m
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          title="Iniciar Modo Focus"
          class="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950/80 text-zinc-300 transition-colors hover:border-sky-500/50 hover:bg-sky-500/10 hover:text-sky-300 active:scale-95"
          @click="emit('focus', task.id)"
        >
          <Timer class="h-4 w-4" />
        </button>

        <button
          v-if="!task.habitId"
          type="button"
          title="Eliminar tarea puntual"
          class="flex h-9 w-8 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
          @click="emit('delete', task.id)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </div>
    </div>

    <!-- 1-tap move actions for incomplete one-off tasks -->
    <div
      v-if="!task.habitId && !satisfied"
      class="mt-2.5 flex items-center gap-2 border-t border-zinc-800/70 pt-2 pl-10"
    >
      <button
        type="button"
        class="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950/80 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition-colors hover:border-sky-500/40 hover:text-sky-300"
        @click="emit('move-tomorrow', task.id)"
      >
        <CalendarPlus class="h-3 w-3" />
        Posponer a mañana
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
