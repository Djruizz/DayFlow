<script setup lang="ts">
import { computed, ref } from 'vue'
import { CheckCircle2, Moon, Shield, X } from 'lucide-vue-next'
import type { DayRecord } from '../types/models'
import { isTaskSatisfied } from '../core/gamification'

type CloseDisposition = 'tomorrow' | 'later' | 'discard'

const props = defineProps<{
  day: DayRecord
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (
    e: 'confirm',
    payload: {
      toTomorrow: string[]
      toLater: string[]
      toDiscard: string[]
    },
  ): void
}>()

const incompleteOneOffs = computed(() =>
  props.day.tasks.filter((t) => !t.habitId && !isTaskSatisfied(t)),
)

const dispositions = ref<Record<string, CloseDisposition>>(
  Object.fromEntries(incompleteOneOffs.value.map((t) => [t.id, 'tomorrow'])),
)

function setDisposition(id: string, value: CloseDisposition) {
  dispositions.value = {
    ...dispositions.value,
    [id]: value,
  }
}

function handleConfirm() {
  const toTomorrow: string[] = []
  const toLater: string[] = []
  const toDiscard: string[] = []

  for (const task of incompleteOneOffs.value) {
    const choice = dispositions.value[task.id] ?? 'tomorrow'
    if (choice === 'tomorrow') toTomorrow.push(task.id)
    else if (choice === 'later') toLater.push(task.id)
    else toDiscard.push(task.id)
  }

  emit('confirm', { toTomorrow, toLater, toDiscard })
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div
      class="w-full max-w-md rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl"
    >
      <div class="mb-4 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
            <Moon class="h-5 w-5" />
          </div>
          <div>
            <h2 class="text-base font-semibold text-zinc-100">Cerrar el día</h2>
            <p class="text-xs text-zinc-400">Guarda tu progreso en el mapa de calor</p>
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

      <!-- Daily recap -->
      <div class="mb-4 grid grid-cols-3 gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3 text-center">
        <div>
          <div class="text-lg font-bold text-zinc-100 tabular-nums">
            {{ day.isRestDay ? 'Descanso' : `${day.completionRate}%` }}
          </div>
          <div class="text-[11px] text-zinc-400">Cumplimiento</div>
        </div>
        <div>
          <div class="text-lg font-bold text-emerald-400 tabular-nums">+{{ day.xpEarned }}</div>
          <div class="text-[11px] text-zinc-400">XP ganados</div>
        </div>
        <div class="flex flex-col items-center justify-center">
          <div
            class="flex items-center gap-1 text-sm font-semibold"
            :class="day.essentialShieldEarned || day.isRestDay ? 'text-amber-300' : 'text-zinc-500'"
          >
            <Shield class="h-4 w-4" />
            {{ day.isRestDay ? 'Congelada' : day.essentialShieldEarned ? 'Segura' : 'Sin escudo' }}
          </div>
          <div class="text-[11px] text-zinc-400">Racha</div>
        </div>
      </div>

      <!-- Incomplete one-off tasks -->
      <div v-if="incompleteOneOffs.length > 0" class="mb-5">
        <p class="mb-1 text-xs font-medium text-zinc-300">
          Tareas puntuales pendientes ({{ incompleteOneOffs.length }}):
        </p>
        <p class="mb-2.5 text-[11px] text-zinc-500">
          Elige qué hacer con cada pendiente antes de cerrar.
        </p>

        <div class="max-h-56 space-y-2 overflow-y-auto pr-1">
          <div
            v-for="task in incompleteOneOffs"
            :key="task.id"
            class="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3"
          >
            <p class="truncate text-xs font-medium text-zinc-100">{{ task.title }}</p>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                class="rounded-lg border py-1.5 text-[11px] font-medium transition-colors"
                :class="
                  (dispositions[task.id] ?? 'tomorrow') === 'tomorrow'
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setDisposition(task.id, 'tomorrow')"
              >
                Mañana
              </button>
              <button
                type="button"
                class="rounded-lg border py-1.5 text-[11px] font-medium transition-colors"
                :class="
                  dispositions[task.id] === 'later'
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setDisposition(task.id, 'later')"
              >
                Para después
              </button>
              <button
                type="button"
                class="rounded-lg border py-1.5 text-[11px] font-medium transition-colors"
                :class="
                  dispositions[task.id] === 'discard'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setDisposition(task.id, 'discard')"
              >
                Descartar
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        v-else
        class="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300"
      >
        <CheckCircle2 class="h-4 w-4 shrink-0" />
        No quedaron tareas puntuales pendientes hoy. ¡Excelente cierre!
      </div>

      <button
        type="button"
        class="w-full rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
        @click="handleConfirm"
      >
        Confirmar cierre del día
      </button>
    </div>
  </div>
</template>
