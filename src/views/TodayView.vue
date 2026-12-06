<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CalendarDays,
  ChevronDown,
  Coffee,
  Flame,
  Inbox,
  Lock,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  Sunset,
  Zap,
} from 'lucide-vue-next'
import {
  BALANCE_BONUS_XP,
  CATEGORIES,
  CATEGORY_META,
  DIFFICULTY_XP,
  SLOT_META,
  TIME_SLOTS,
  type Category,
  type Difficulty,
  type HabitTemplate,
  type PlannedTask,
  type TaskDestination,
  type TaskMode,
  type TimeSlot,
} from '../types/models'
import { formatShortDate, isEveningNow } from '../utils/dates'
import { useAppStore } from '../stores/useAppStore'
import TaskCard from '../components/TaskCard.vue'
import PlannedTaskCard from '../components/PlannedTaskCard.vue'
import QuickTaskModal from '../components/QuickTaskModal.vue'
import CloseDayModal from '../components/CloseDayModal.vue'
import LaterInboxModal from '../components/LaterInboxModal.vue'

const store = useAppStore()

const dayView = ref<'today' | 'tomorrow'>('today')
const showQuickModal = ref(false)
const quickModalDestination = ref<TaskDestination>('today')
const editingTask = ref<PlannedTask | null>(null)
const editingSource = ref<'tomorrow' | 'later' | null>(null)
const reopenLaterAfterQuick = ref(false)

const showCloseDayModal = ref(false)
const showLaterModal = ref(false)

const collapsedSlots = ref<Record<TimeSlot, boolean>>({
  morning: false,
  afternoon: false,
  evening: false,
})

const eveningHighlight = computed(() => isEveningNow())
const today = computed(() => store.todayRecord)

const tasksBySlot = computed(() => {
  const map: Record<TimeSlot, typeof today.value.tasks> = {
    morning: [],
    afternoon: [],
    evening: [],
  }
  for (const task of today.value.tasks) {
    map[task.slot].push(task)
  }
  return map
})

const tomorrowHabitsBySlot = computed(() => {
  const map: Record<TimeSlot, HabitTemplate[]> = {
    morning: [],
    afternoon: [],
    evening: [],
  }
  for (const habit of store.tomorrowBaseHabits) {
    map[habit.slot].push(habit)
  }
  return map
})

const tomorrowTasksBySlot = computed(() => {
  const map: Record<TimeSlot, PlannedTask[]> = {
    morning: [],
    afternoon: [],
    evening: [],
  }
  for (const task of store.state.tomorrowTasks) {
    map[task.slot ?? 'morning'].push(task)
  }
  return map
})

const slotIcons: Record<TimeSlot, typeof Sun> = {
  morning: Sun,
  afternoon: Sunset,
  evening: Moon,
}

// Rollover selection state for unclosed previous day
const rolloverDispositions = ref<Record<string, 'today' | 'later' | 'discard'>>({})

function getRolloverChoice(id: string): 'today' | 'later' | 'discard' {
  return rolloverDispositions.value[id] ?? 'today'
}

function setRolloverChoice(id: string, choice: 'today' | 'later' | 'discard') {
  rolloverDispositions.value = {
    ...rolloverDispositions.value,
    [id]: choice,
  }
}

function handleApplyRollover(moveAllToday = false) {
  if (!store.pendingRollover) return
  if (moveAllToday) {
    store.resolvePendingRollover({
      toToday: store.pendingRollover.tasks.map((t) => t.id),
      toLater: [],
    })
  } else {
    const toToday: string[] = []
    const toLater: string[] = []
    for (const t of store.pendingRollover.tasks) {
      const c = getRolloverChoice(t.id)
      if (c === 'today') toToday.push(t.id)
      else if (c === 'later') toLater.push(t.id)
    }
    store.resolvePendingRollover({ toToday, toLater })
  }
  rolloverDispositions.value = {}
}

function openNewTaskModal(dest: TaskDestination, fromLater = false) {
  editingTask.value = null
  editingSource.value = null
  quickModalDestination.value = dest
  reopenLaterAfterQuick.value = fromLater
  if (fromLater) showLaterModal.value = false
  showQuickModal.value = true
}

function openEditPlannedModal(source: 'tomorrow' | 'later', task: PlannedTask) {
  editingTask.value = task
  editingSource.value = source
  quickModalDestination.value = source
  reopenLaterAfterQuick.value = source === 'later'
  if (source === 'later') showLaterModal.value = false
  showQuickModal.value = true
}

function closeQuickModal() {
  showQuickModal.value = false
  editingTask.value = null
  editingSource.value = null
  if (reopenLaterAfterQuick.value) {
    reopenLaterAfterQuick.value = false
    showLaterModal.value = true
  }
}

function handleQuickSubmit(payload: {
  title: string
  destination: TaskDestination
  slot?: TimeSlot
  category: Category
  difficulty: Difficulty
  mode: TaskMode
  focusXpPerSession: number
  defaultFocusMinutes: number
}) {
  if (editingTask.value && editingSource.value) {
    store.updatePlannedTask(editingSource.value, editingTask.value.id, payload)
  } else {
    store.addOneOffTask(payload)
  }
  closeQuickModal()
}

function handleCloseDayConfirm(payload: {
  toTomorrow: string[]
  toLater: string[]
  toDiscard: string[]
}) {
  store.closeToday(payload)
  showCloseDayModal.value = false
}
</script>

<template>
  <div class="space-y-4 pb-36">
    <!-- Top Day Switcher & Later Inbox Bar -->
    <div class="flex items-center justify-between gap-2">
      <div class="inline-flex rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1">
        <button
          type="button"
          class="rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors"
          :class="
            dayView === 'today'
              ? 'bg-emerald-500 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          "
          @click="dayView = 'today'"
        >
          Hoy
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors"
          :class="
            dayView === 'tomorrow'
              ? 'bg-sky-500 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-200'
          "
          @click="dayView = 'tomorrow'"
        >
          Mañana
          <span
            v-if="store.tomorrowTasksCount > 0"
            class="rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
            :class="
              dayView === 'tomorrow'
                ? 'bg-zinc-950/20 text-zinc-950'
                : 'bg-zinc-800 text-sky-300'
            "
          >
            {{ store.tomorrowTasksCount }}
          </span>
        </button>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-violet-500/40 hover:text-violet-200"
        @click="showLaterModal = true"
      >
        <Inbox class="h-3.5 w-3.5 text-violet-400" />
        <span>Para después</span>
        <span
          class="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-300 tabular-nums"
        >
          {{ store.laterTasksCount }}
        </span>
      </button>
    </div>

    <!-- ==================== TODAY VIEW ==================== -->
    <template v-if="dayView === 'today'">
      <!-- Status Header -->
      <header class="rounded-3xl border border-zinc-800/90 bg-zinc-900/80 p-4 shadow-lg">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="DayFlow"
              class="h-9 w-9 shrink-0 rounded-xl"
            />
            <div>
              <p class="text-xs font-medium uppercase tracking-wider text-zinc-400">
                {{ store.state.season.name }}
              </p>
              <h1 class="mt-0.5 text-lg font-bold capitalize text-zinc-100">
                {{ formatShortDate(store.todayKey) }}
              </h1>
            </div>
          </div>

          <!-- Discrete Rest Mode toggle -->
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
            :class="
              today.isRestDay
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            "
            @click="store.toggleRestDay()"
          >
            <Coffee class="h-3.5 w-3.5" />
            {{ today.isRestDay ? 'Descanso activo' : 'Descanso' }}
          </button>
        </div>

        <!-- Streak & XP Row -->
        <div class="mt-4 grid grid-cols-2 gap-2.5">
          <div
            class="flex items-center justify-between rounded-2xl border p-3 transition-colors"
            :class="
              today.isRestDay
                ? 'border-sky-500/30 bg-sky-500/10'
                : store.streakStats.todaySecured
                  ? 'border-amber-500/35 bg-amber-500/10'
                  : 'border-zinc-800 bg-zinc-950/70'
            "
          >
            <div>
              <p class="text-[11px] font-medium text-zinc-400">Racha actual</p>
              <div class="mt-0.5 flex items-baseline gap-1">
                <span class="text-2xl font-bold text-zinc-100 tabular-nums">
                  {{ store.streakStats.currentStreak }}
                </span>
                <span class="text-xs text-zinc-400">
                  {{ store.streakStats.currentStreak === 1 ? 'día' : 'días' }}
                </span>
              </div>
            </div>
            <div
              class="flex h-10 w-10 items-center justify-center rounded-xl"
              :class="
                today.isRestDay
                  ? 'bg-sky-500/20 text-sky-300'
                  : store.streakStats.todaySecured
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-zinc-900 text-zinc-600'
              "
              :title="
                today.isRestDay
                  ? 'Racha congelada por Modo Descanso'
                  : store.streakStats.todaySecured
                    ? 'Escudo de racha asegurado hoy'
                    : 'Completa tus hábitos Esenciales para asegurar hoy'
              "
            >
              <Shield v-if="store.streakStats.todaySecured || today.isRestDay" class="h-5 w-5" />
              <Flame v-else class="h-5 w-5" />
            </div>
          </div>

          <button
            type="button"
            class="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3 text-left transition-colors hover:border-emerald-500/30"
            @click="store.activeTab = 'rewards'"
          >
            <div>
              <p class="text-[11px] font-medium text-zinc-400">Saldo disponible</p>
              <div class="mt-0.5 flex items-baseline gap-1">
                <span class="text-2xl font-bold text-emerald-400 tabular-nums">
                  {{ store.xpSummary.availableXp }}
                </span>
                <span class="text-xs text-emerald-500/80">XP</span>
              </div>
            </div>
            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Zap class="h-5 w-5" />
            </div>
          </button>
        </div>

        <!-- Daily Progress Bar -->
        <div class="mt-4">
          <div class="mb-1.5 flex items-center justify-between text-xs">
            <span class="text-zinc-400">Progreso de hoy</span>
            <span class="font-semibold text-zinc-200 tabular-nums">
              {{ today.completionRate }}% · +{{ today.xpEarned }} XP
            </span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              :style="{ width: `${today.completionRate}%` }"
            />
          </div>
        </div>

        <!-- Daily Balance Bonus Indicator -->
        <div
          class="mt-3.5 space-y-2 rounded-2xl border px-3 py-2.5 text-xs transition-colors"
          :class="
            today.balanceBonusAwarded
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-400'
          "
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <Sparkles
                class="h-3.5 w-3.5 shrink-0"
                :class="today.balanceBonusAwarded ? 'text-emerald-400' : 'text-zinc-500'"
              />
              <span class="font-medium">Bono de Equilibrio</span>
            </div>
            <span
              class="whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold"
              :class="
                today.balanceBonusAwarded
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-zinc-800/80 text-zinc-500'
              "
            >
              +{{ BALANCE_BONUS_XP }} XP
            </span>
          </div>

          <div class="grid grid-cols-3 gap-1.5">
            <span
              v-for="cat in CATEGORIES"
              :key="cat"
              class="inline-flex items-center justify-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition-all"
              :class="
                store.completedCategoriesToday.has(cat)
                  ? CATEGORY_META[cat].badgeClass
                  : 'border-zinc-800 bg-zinc-900 text-zinc-500'
              "
            >
              <span
                class="h-1.5 w-1.5 shrink-0 rounded-full"
                :class="
                  store.completedCategoriesToday.has(cat)
                    ? CATEGORY_META[cat].dotClass
                    : 'bg-zinc-600'
                "
              />
              {{ CATEGORY_META[cat].shortLabel }}
            </span>
          </div>
        </div>
      </header>

      <!-- Rest Day Banner -->
      <div
        v-if="today.isRestDay"
        class="flex items-center gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-200"
      >
        <Coffee class="h-5 w-5 shrink-0 text-sky-300" />
        <p>
          <strong>Día de descanso libre.</strong> Tu racha está congelada y hoy no penaliza tus métricas. Disfruta y recarga energía.
        </p>
      </div>

      <!-- Pending Rollover from Unclosed Previous Day -->
      <div
        v-if="store.pendingRollover && store.pendingRollover.tasks.length > 0"
        class="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4"
      >
        <div>
          <h2 class="text-sm font-semibold text-amber-200">
            Pendientes del {{ formatShortDate(store.pendingRollover.sourceDate) }}
          </h2>
          <p class="mt-0.5 text-xs text-amber-200/80">
            Quedaron tareas puntuales sin cerrar ayer. Decide qué hacer con ellas:
          </p>
        </div>

        <div class="space-y-2">
          <div
            v-for="t in store.pendingRollover.tasks"
            :key="t.id"
            class="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5"
          >
            <p class="text-xs font-medium text-zinc-100">{{ t.title }}</p>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                class="rounded-lg border py-1 text-[11px] font-medium"
                :class="
                  getRolloverChoice(t.id) === 'today'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setRolloverChoice(t.id, 'today')"
              >
                Traer a hoy
              </button>
              <button
                type="button"
                class="rounded-lg border py-1 text-[11px] font-medium"
                :class="
                  getRolloverChoice(t.id) === 'later'
                    ? 'border-violet-500/50 bg-violet-500/15 text-violet-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setRolloverChoice(t.id, 'later')"
              >
                Para después
              </button>
              <button
                type="button"
                class="rounded-lg border py-1 text-[11px] font-medium"
                :class="
                  getRolloverChoice(t.id) === 'discard'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                "
                @click="setRolloverChoice(t.id, 'discard')"
              >
                Descartar
              </button>
            </div>
          </div>
        </div>

        <div class="flex gap-2">
          <button
            type="button"
            class="flex-1 rounded-xl bg-amber-400 py-2 text-xs font-semibold text-zinc-950"
            @click="handleApplyRollover(true)"
          >
            Traer todas a hoy
          </button>
          <button
            type="button"
            class="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2 text-xs font-medium text-zinc-200"
            @click="handleApplyRollover(false)"
          >
            Aplicar selección
          </button>
        </div>
      </div>

      <!-- Time Slot Sections (Hoy) -->
      <section
        v-for="slot in TIME_SLOTS"
        :key="slot"
        class="space-y-2.5"
      >
        <button
          type="button"
          class="flex w-full items-center justify-between px-1 text-left"
          @click="collapsedSlots[slot] = !collapsedSlots[slot]"
        >
          <div class="flex items-center gap-2">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg border"
              :class="SLOT_META[slot].badgeClass"
            >
              <component :is="slotIcons[slot]" class="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 class="text-sm font-semibold text-zinc-100">{{ SLOT_META[slot].label }}</h2>
            </div>
            <span class="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400 tabular-nums">
              {{ tasksBySlot[slot].length }}
            </span>
          </div>

          <ChevronDown
            class="h-4 w-4 text-zinc-500 transition-transform"
            :class="collapsedSlots[slot] ? '-rotate-90' : ''"
          />
        </button>

        <div v-show="!collapsedSlots[slot]" class="space-y-2">
          <TaskCard
            v-for="task in tasksBySlot[slot]"
            :key="task.id"
            :task="task"
            @toggle="store.toggleTask"
            @focus="store.openFocusForTask"
            @delete="store.deleteDailyTask"
            @move-tomorrow="store.moveTodayTaskToTomorrow"
            @move-later="store.moveTodayTaskToLater"
          />

          <div
            v-if="tasksBySlot[slot].length === 0"
            class="rounded-2xl border border-dashed border-zinc-800/90 px-4 py-4 text-center text-xs text-zinc-500"
          >
            Sin actividades en {{ SLOT_META[slot].label.toLowerCase() }}.
          </div>
        </div>
      </section>

      <!-- Close Day Action -->
      <div
        class="rounded-2xl border p-4 transition-colors"
        :class="
          eveningHighlight || today.closed
            ? 'border-indigo-500/35 bg-indigo-500/10'
            : 'border-zinc-800/80 bg-zinc-900/50'
        "
      >
        <div class="flex items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-semibold text-zinc-100">
              {{ today.closed ? 'Jornada cerrada' : 'Cierre del día' }}
            </h3>
            <p class="mt-0.5 text-xs text-zinc-400">
              {{
                today.closed
                  ? 'Progreso guardado en tu mapa de calor. Puedes seguir ajustando si lo necesitas.'
                  : 'Guarda tu porcentaje final y decide qué hacer con los pendientes.'
              }}
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors"
            :class="
              eveningHighlight
                ? 'bg-indigo-400 text-zinc-950 hover:bg-indigo-300'
                : 'border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
            "
            @click="showCloseDayModal = true"
          >
            {{ today.closed ? 'Revisar cierre' : 'Cerrar día' }}
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== TOMORROW VIEW ==================== -->
    <template v-else>
      <header class="rounded-3xl border border-sky-500/25 bg-gradient-to-br from-sky-950/35 via-zinc-900 to-zinc-900 p-4 shadow-lg">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs font-medium uppercase tracking-wider text-sky-300/80">
              Planeación de mañana
            </p>
            <h1 class="mt-0.5 text-lg font-bold capitalize text-zinc-100">
              {{ formatShortDate(store.tomorrowKey) }}
            </h1>
          </div>
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
            <CalendarDays class="h-5 w-5" />
          </div>
        </div>
        <p class="mt-2 text-xs text-zinc-400">
          Organiza el día siguiente sin afectar tus métricas de hoy. Se activarán automáticamente mañana.
        </p>
        <div class="mt-3 flex items-center gap-3 text-[11px] text-zinc-400">
          <span class="rounded-full bg-zinc-950/80 px-2.5 py-1 border border-zinc-800">
            {{ store.tomorrowBaseHabits.length }}
            {{ store.tomorrowBaseHabits.length === 1 ? 'hábito base previsto' : 'hábitos base previstos' }}
          </span>
          <span class="rounded-full bg-sky-500/15 px-2.5 py-1 text-sky-300 font-medium">
            {{ store.tomorrowTasksCount }}
            {{ store.tomorrowTasksCount === 1 ? 'tarea puntual' : 'tareas puntuales' }}
          </span>
        </div>
      </header>

      <!-- Tomorrow Slots -->
      <section
        v-for="slot in TIME_SLOTS"
        :key="`tomorrow-${slot}`"
        class="space-y-2.5"
      >
        <div class="flex items-center justify-between px-1">
          <div class="flex items-center gap-2">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-lg border"
              :class="SLOT_META[slot].badgeClass"
            >
              <component :is="slotIcons[slot]" class="h-3.5 w-3.5" />
            </span>
            <h2 class="text-sm font-semibold text-zinc-100">{{ SLOT_META[slot].label }}</h2>
            <span class="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-400 tabular-nums">
              {{ tomorrowHabitsBySlot[slot].length + tomorrowTasksBySlot[slot].length }}
            </span>
          </div>
        </div>

        <div class="space-y-2">
          <!-- Locked Base Habits Preview -->
          <div
            v-for="habit in tomorrowHabitsBySlot[slot]"
            :key="`preview-${habit.id}`"
            class="flex items-center gap-3 rounded-2xl border border-zinc-800/60 bg-zinc-900/35 p-3 opacity-75"
          >
            <div
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-800 bg-zinc-950 text-zinc-500"
              title="Vista previa bloqueada hasta mañana"
            >
              <Lock class="h-3.5 w-3.5" />
            </div>

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-zinc-300">{{ habit.title }}</p>
              <div class="mt-1 flex flex-wrap items-center gap-1.5">
                <span
                  class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  :class="CATEGORY_META[habit.category].badgeClass"
                >
                  {{ CATEGORY_META[habit.category].label }}
                </span>
                <span class="inline-flex items-center gap-1 rounded-full bg-zinc-800/80 px-2 py-0.5 text-[10px] text-zinc-400">
                  Hábito base
                </span>
                <span
                  v-if="habit.isEssential"
                  class="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300"
                >
                  <Shield class="h-2.5 w-2.5" />
                  Esencial
                </span>
                <span class="text-[10px] text-zinc-500 tabular-nums">
                  +{{ habit.mode === 'focus' ? `${habit.focusXpPerSession} XP/ses.` : `${DIFFICULTY_XP[habit.difficulty]} XP` }}
                </span>
              </div>
            </div>
          </div>

          <!-- Editable One-Off Tasks for Tomorrow -->
          <PlannedTaskCard
            v-for="task in tomorrowTasksBySlot[slot]"
            :key="task.id"
            :task="task"
            @move-today="store.moveTomorrowTaskToToday"
            @move-later="store.moveTomorrowTaskToLater"
            @edit="openEditPlannedModal('tomorrow', $event)"
            @delete="store.deletePlannedTask('tomorrow', $event)"
          />

          <div
            v-if="tomorrowHabitsBySlot[slot].length === 0 && tomorrowTasksBySlot[slot].length === 0"
            class="rounded-2xl border border-dashed border-zinc-800/90 px-4 py-4 text-center text-xs text-zinc-500"
          >
            Sin actividades previstas en {{ SLOT_META[slot].label.toLowerCase() }}.
          </div>
        </div>
      </section>
    </template>

    <!-- Floating Quick Add Button -->
    <button
      type="button"
      :aria-label="dayView === 'today' ? 'Agregar tarea puntual para hoy' : 'Planear tarea para mañana'"
      class="fab-bottom fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform active:scale-95 sm:right-[max(1rem,calc(50%-13rem))]"
      :class="
        dayView === 'today'
          ? 'bg-emerald-500 text-zinc-950 shadow-emerald-500/25 hover:bg-emerald-400'
          : 'bg-sky-500 text-zinc-950 shadow-sky-500/25 hover:bg-sky-400'
      "
      @click="openNewTaskModal(dayView)"
    >
      <Plus class="h-5 w-5 stroke-[2.5]" />
    </button>

    <QuickTaskModal
      v-if="showQuickModal"
      :initial-destination="quickModalDestination"
      :editing-task="editingTask"
      @close="closeQuickModal"
      @submit="handleQuickSubmit"
    />

    <CloseDayModal
      v-if="showCloseDayModal"
      :day="today"
      @close="showCloseDayModal = false"
      @confirm="handleCloseDayConfirm"
    />

    <LaterInboxModal
      v-if="showLaterModal"
      :tasks="store.state.laterTasks"
      @close="showLaterModal = false"
      @add="openNewTaskModal('later', true)"
      @edit="openEditPlannedModal('later', $event)"
      @delete="store.deletePlannedTask('later', $event)"
      @move-today="store.moveLaterTaskToToday"
      @move-tomorrow="store.moveLaterTaskToTomorrow"
    />
  </div>
</template>
