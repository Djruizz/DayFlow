<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-vue-next'
import {
  CATEGORIES,
  CATEGORY_META,
  type DayRecord,
} from '../types/models'
import {
  compareDateKeys,
  formatDayNumber,
  formatShortDate,
  getDateRange,
} from '../utils/dates'
import { isTaskSatisfied } from '../core/gamification'
import { useAppStore } from '../stores/useAppStore'

const store = useAppStore()
const selectedDateKey = ref<string | null>(null)

const seasonDates = computed(() =>
  getDateRange(store.state.season.startDate, store.state.season.endDate),
)

const selectedDayRecord = computed<DayRecord | null>(() => {
  if (!selectedDateKey.value) return null
  return store.state.days[selectedDateKey.value] ?? null
})

function getCellClass(dateKey: string): string {
  const isToday = dateKey === store.todayKey
  const isFuture = compareDateKeys(dateKey, store.todayKey) > 0
  const rec = store.state.days[dateKey]

  const ring = isToday ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-950' : ''

  if (isFuture) {
    return `border border-dashed border-zinc-800/80 bg-zinc-950/40 text-zinc-600 ${ring}`
  }
  if (!rec) {
    return `border border-zinc-800/80 bg-zinc-900/60 text-zinc-500 ${ring}`
  }
  if (rec.isRestDay) {
    return `border border-sky-500/40 bg-sky-500/20 text-sky-200 ${ring}`
  }
  if (rec.completionRate === 0) {
    return `border border-zinc-800 bg-zinc-900 text-zinc-500 ${ring}`
  }
  if (rec.completionRate < 40) {
    return `border border-emerald-900 bg-emerald-950/80 text-emerald-300 ${ring}`
  }
  if (rec.completionRate < 75) {
    return `border border-emerald-700/70 bg-emerald-800/60 text-emerald-100 ${ring}`
  }
  if (rec.completionRate < 100) {
    return `border border-emerald-500/70 bg-emerald-600/75 text-zinc-950 font-semibold ${ring}`
  }
  return `border border-emerald-400 bg-emerald-400 text-zinc-950 font-bold ${ring}`
}

function handleSelectDay(dateKey: string) {
  if (compareDateKeys(dateKey, store.todayKey) > 0) return
  selectedDateKey.value = dateKey
}

const formattedFocusHours = computed(() => {
  const mins = store.seasonStats.totalFocusMinutes
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
})

const totalCategoryCompleted = computed(() =>
  CATEGORIES.reduce(
    (sum, cat) => sum + store.seasonStats.categoryCompletedCounts[cat],
    0,
  ),
)

function categoryPercent(cat: (typeof CATEGORIES)[number]): number {
  if (totalCategoryCompleted.value === 0) return 0
  return Math.round(
    (store.seasonStats.categoryCompletedCounts[cat] / totalCategoryCompleted.value) * 100,
  )
}
</script>

<template>
  <div class="space-y-5 pb-28">
    <header class="px-1">
      <p class="text-xs font-medium uppercase tracking-wider text-zinc-400">
        {{ store.state.season.name }}
      </p>
      <h1 class="mt-0.5 text-xl font-bold text-zinc-100">Progreso y Constancia</h1>
      <p class="mt-0.5 text-xs text-zinc-400">
        {{ formatShortDate(store.state.season.startDate) }} —
        {{ formatShortDate(store.state.season.endDate) }} ({{ seasonDates.length }} días)
      </p>
    </header>

    <!-- Season Heatmap -->
    <section class="rounded-3xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-100">Mapa de calor</h2>
        <span class="text-[11px] text-zinc-400">Toca un día para ver detalle</span>
      </div>

      <div class="grid grid-cols-7 gap-2">
        <button
          v-for="dateKey in seasonDates"
          :key="dateKey"
          type="button"
          class="flex aspect-square flex-col items-center justify-center rounded-xl text-xs transition-transform active:scale-95"
          :class="getCellClass(dateKey)"
          :title="formatShortDate(dateKey)"
          @click="handleSelectDay(dateKey)"
        >
          <span class="tabular-nums">{{ formatDayNumber(dateKey) }}</span>
        </button>
      </div>

      <!-- Legend -->
      <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-[11px] text-zinc-400">
        <div class="flex items-center gap-1.5">
          <span>Menos</span>
          <span class="h-3 w-3 rounded bg-zinc-900 border border-zinc-800" />
          <span class="h-3 w-3 rounded bg-emerald-950 border border-emerald-900" />
          <span class="h-3 w-3 rounded bg-emerald-800/70" />
          <span class="h-3 w-3 rounded bg-emerald-600/80" />
          <span class="h-3 w-3 rounded bg-emerald-400" />
          <span>100%</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="h-3 w-3 rounded border border-sky-500/40 bg-sky-500/20" />
          <span>Descanso</span>
        </div>
      </div>
    </section>

    <!-- Simple Stats Grid -->
    <section class="grid grid-cols-3 gap-2.5">
      <div class="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5">
        <Flame class="h-4 w-4 text-amber-400" />
        <p class="mt-2 text-xl font-bold text-zinc-100 tabular-nums">
          {{ store.streakStats.maxStreak }}
        </p>
        <p class="text-[11px] text-zinc-400">Racha máx.</p>
      </div>

      <div class="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5">
        <Zap class="h-4 w-4 text-emerald-400" />
        <p class="mt-2 text-xl font-bold text-zinc-100 tabular-nums">
          {{ store.seasonStats.totalXpEarned }}
        </p>
        <p class="text-[11px] text-zinc-400">XP ganados</p>
      </div>

      <div class="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-3.5">
        <Clock class="h-4 w-4 text-sky-400" />
        <p class="mt-2 text-xl font-bold text-zinc-100 tabular-nums">
          {{ formattedFocusHours }}
        </p>
        <p class="text-[11px] text-zinc-400">Modo Focus</p>
      </div>
    </section>

    <!-- Category Breakdown -->
    <section class="space-y-3 rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-4">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-100">Desglose por categoría</h2>
        <span class="text-xs text-zinc-400 tabular-nums">
          {{ totalCategoryCompleted }} completadas
        </span>
      </div>

      <div class="space-y-3">
        <div v-for="cat in CATEGORIES" :key="cat" class="space-y-1">
          <div class="flex items-center justify-between text-xs">
            <span class="flex items-center gap-1.5 font-medium text-zinc-200">
              <span class="h-2 w-2 rounded-full" :class="CATEGORY_META[cat].dotClass" />
              {{ CATEGORY_META[cat].label }}
            </span>
            <span class="text-zinc-400 tabular-nums">
              {{ store.seasonStats.categoryCompletedCounts[cat] }} ({{ categoryPercent(cat) }}%)
            </span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              class="h-full rounded-full transition-all duration-300"
              :class="CATEGORY_META[cat].barClass"
              :style="{ width: `${categoryPercent(cat)}%` }"
            />
          </div>
        </div>
      </div>
    </section>

    <!-- Day Detail Sheet -->
    <div
      v-if="selectedDateKey"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      @click.self="selectedDateKey = null"
    >
      <div class="w-full max-w-md rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl">
        <div class="mb-4 flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold capitalize text-zinc-100">
              {{ formatShortDate(selectedDateKey) }}
            </h3>
            <p class="text-xs text-zinc-400">Resumen de la jornada</p>
          </div>
          <button
            type="button"
            class="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            @click="selectedDateKey = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <template v-if="selectedDayRecord">
          <div class="mb-4 flex flex-wrap gap-2">
            <span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              <Zap class="h-3.5 w-3.5" />
              +{{ selectedDayRecord.xpEarned }} XP
            </span>
            <span class="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200">
              {{ selectedDayRecord.completionRate }}% cumplido
            </span>
            <span
              v-if="selectedDayRecord.isRestDay"
              class="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300"
            >
              <Coffee class="h-3.5 w-3.5" />
              Modo Descanso
            </span>
            <span
              v-if="selectedDayRecord.essentialShieldEarned"
              class="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300"
            >
              <Shield class="h-3.5 w-3.5" />
              Escudo de Racha
            </span>
            <span
              v-if="selectedDayRecord.balanceBonusAwarded"
              class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300"
            >
              <Sparkles class="h-3.5 w-3.5" />
              Bono Equilibrio
            </span>
          </div>

          <div class="max-h-60 space-y-2 overflow-y-auto pr-1">
            <div
              v-for="task in selectedDayRecord.tasks"
              :key="task.id"
              class="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
            >
              <div class="flex items-center gap-2 min-w-0">
                <CheckCircle2
                  class="h-4 w-4 shrink-0"
                  :class="isTaskSatisfied(task) ? 'text-emerald-400' : 'text-zinc-600'"
                />
                <span
                  class="truncate"
                  :class="isTaskSatisfied(task) ? 'text-zinc-200' : 'text-zinc-500'"
                >
                  {{ task.title }}
                </span>
              </div>
              <span
                v-if="task.focusMinutes > 0"
                class="shrink-0 text-[11px] text-sky-300 tabular-nums"
              >
                {{ task.focusMinutes }}m Focus
              </span>
            </div>
          </div>
        </template>

        <div
          v-else
          class="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-5 text-center text-xs text-zinc-400"
        >
          No hubo registros de actividad guardados en esta fecha.
        </div>
      </div>
    </div>
  </div>
</template>
