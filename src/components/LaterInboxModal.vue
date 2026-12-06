<script setup lang="ts">
import { ref } from 'vue'
import {
  CalendarPlus,
  Edit3,
  Inbox,
  Plus,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-vue-next'
import {
  CATEGORY_META,
  SLOT_META,
  TIME_SLOTS,
  type PlannedTask,
  type TimeSlot,
} from '../types/models'

defineProps<{
  tasks: PlannedTask[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'add'): void
  (e: 'edit', task: PlannedTask): void
  (e: 'delete', taskId: string): void
  (e: 'move-today', taskId: string, slot: TimeSlot): void
  (e: 'move-tomorrow', taskId: string, slot: TimeSlot): void
}>()

const slotPicker = ref<{ taskId: string; target: 'today' | 'tomorrow' } | null>(null)

function handleMoveRequest(task: PlannedTask, target: 'today' | 'tomorrow') {
  if (task.slot) {
    if (target === 'today') emit('move-today', task.id, task.slot)
    else emit('move-tomorrow', task.id, task.slot)
    return
  }
  slotPicker.value = { taskId: task.id, target }
}

function confirmSlotPick(slot: TimeSlot) {
  if (!slotPicker.value) return
  const { taskId, target } = slotPicker.value
  slotPicker.value = null
  if (target === 'today') emit('move-today', taskId, slot)
  else emit('move-tomorrow', taskId, slot)
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div
      class="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl"
    >
      <!-- Header -->
      <div class="mb-4 flex items-start justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <Inbox class="h-5 w-5" />
          </div>
          <div>
            <h2 class="text-base font-semibold text-zinc-100">
              Para después ({{ tasks.length }})
            </h2>
            <p class="text-xs text-zinc-400">
              Ideas y pendientes sin fecha · no caducan
            </p>
          </div>
        </div>

        <button
          type="button"
          class="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Task list -->
      <div class="flex-1 space-y-2.5 overflow-y-auto pr-1">
        <div
          v-if="tasks.length === 0"
          class="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/50 px-4 py-8 text-center text-xs text-zinc-500"
        >
          Tu bandeja está vacía. Anota aquí ideas o pendientes sin fecha para no distraerte hoy.
        </div>

        <div
          v-for="task in tasks"
          :key="task.id"
          class="rounded-2xl border border-zinc-800 bg-zinc-950/75 p-3.5"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-zinc-100">{{ task.title }}</p>
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                  :class="CATEGORY_META[task.category].badgeClass"
                >
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="CATEGORY_META[task.category].dotClass"
                  />
                  {{ CATEGORY_META[task.category].label }}
                </span>

                <span
                  class="inline-flex items-center gap-0.5 rounded-full bg-zinc-800/90 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 tabular-nums"
                >
                  <Zap class="h-3 w-3" />
                  {{
                    task.mode === 'focus'
                      ? `+${task.focusXpPerSession} XP/sesión`
                      : `+${task.xpValue} XP`
                  }}
                </span>

                <span
                  v-if="task.slot"
                  class="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                  :class="SLOT_META[task.slot].badgeClass"
                >
                  {{ SLOT_META[task.slot].label }}
                </span>
                <span
                  v-else
                  class="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-500"
                >
                  Sin franja
                </span>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                title="Editar"
                class="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                @click="emit('edit', task)"
              >
                <Edit3 class="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Eliminar"
                class="flex h-8 w-8 items-center justify-center rounded-xl text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                @click="emit('delete', task.id)"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>

          <!-- Inline slot picker if task has no slot -->
          <div
            v-if="slotPicker && slotPicker.taskId === task.id"
            class="mt-3 rounded-xl border border-zinc-800 bg-zinc-900 p-2.5"
          >
            <div class="mb-2 flex items-center justify-between text-[11px] text-zinc-300">
              <span>
                Elige franja para {{ slotPicker.target === 'today' ? 'Hoy' : 'Mañana' }}:
              </span>
              <button
                type="button"
                class="text-zinc-500 hover:text-zinc-200"
                @click="slotPicker = null"
              >
                Cancelar
              </button>
            </div>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="s in TIME_SLOTS"
                :key="s"
                type="button"
                class="rounded-lg border border-zinc-700 bg-zinc-950 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500 hover:text-emerald-300"
                @click="confirmSlotPick(s)"
              >
                {{ SLOT_META[s].label }}
              </button>
            </div>
          </div>

          <!-- 1-tap actions -->
          <div v-else class="mt-2.5 flex items-center gap-2 border-t border-zinc-800/70 pt-2">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
              @click="handleMoveRequest(task, 'today')"
            >
              <Sun class="h-3 w-3" />
              Hacer hoy
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
              @click="handleMoveRequest(task, 'tomorrow')"
            >
              <CalendarPlus class="h-3 w-3" />
              Planear mañana
            </button>
          </div>
        </div>
      </div>

      <!-- Footer add button -->
      <button
        type="button"
        class="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-500/20 border border-violet-500/30 py-3 text-sm font-semibold text-violet-200 transition-colors hover:bg-violet-500/30"
        @click="emit('add')"
      >
        <Plus class="h-4 w-4" />
        Agregar a Para después
      </button>
    </div>
  </div>
</template>
