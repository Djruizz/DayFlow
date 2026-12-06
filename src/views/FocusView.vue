<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Square,
  X,
  Zap,
} from 'lucide-vue-next'
import {
  CATEGORY_META,
  MIN_STOPWATCH_MINUTES_FOR_XP,
  type DailyTask,
} from '../types/models'
import { useWakeLock } from '../composables/useWakeLock'
import { useSoundAlert } from '../composables/useSoundAlert'

const props = defineProps<{
  task: DailyTask
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'complete', payload: { taskId: string; minutes: number; sessionsEarned: number }): void
}>()

type TimerMode = 'pomodoro' | 'stopwatch'
const timerMode = ref<TimerMode>('pomodoro')
const selectedMinutes = ref<number>(props.task.defaultFocusMinutes || 25)
const presets = [15, 25, 45, 60]

const isRunning = ref(false)
const hasStarted = ref(false)
const sessionFinished = ref(false)
const finishedSummary = ref<{ minutes: number; sessionsEarned: number; xpEarned: number } | null>(null)

// Timestamp-based tracking so backgrounding phone never drifts
const accumulatedMs = ref(0)
const startedAtMs = ref<number | null>(null)
const nowMs = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null

const wakeLock = useWakeLock()
const { playFocusCompleteSound } = useSoundAlert()

const elapsedMs = computed(() => {
  if (isRunning.value && startedAtMs.value !== null) {
    return accumulatedMs.value + Math.max(0, nowMs.value - startedAtMs.value)
  }
  return accumulatedMs.value
})

const targetMs = computed(() => selectedMinutes.value * 60 * 1000)

const displayMs = computed(() => {
  if (timerMode.value === 'pomodoro') {
    return Math.max(0, targetMs.value - elapsedMs.value)
  }
  return elapsedMs.value
})

const progressRatio = computed(() => {
  if (timerMode.value === 'pomodoro') {
    return Math.min(1, elapsedMs.value / Math.max(1, targetMs.value))
  }
  // Stopwatch fills one loop every 25 minutes
  return (elapsedMs.value % (25 * 60 * 1000)) / (25 * 60 * 1000)
})

const formattedClock = computed(() => {
  const totalSeconds =
    timerMode.value === 'pomodoro'
      ? Math.ceil(displayMs.value / 1000)
      : Math.floor(displayMs.value / 1000)
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
})

function stopTicker() {
  if (ticker) {
    clearInterval(ticker)
    ticker = null
  }
}

function startTimer() {
  if (isRunning.value) return
  sessionFinished.value = false
  finishedSummary.value = null
  hasStarted.value = true
  isRunning.value = true
  startedAtMs.value = Date.now()
  nowMs.value = Date.now()
  void wakeLock.acquire()

  stopTicker()
  ticker = setInterval(() => {
    nowMs.value = Date.now()
    if (timerMode.value === 'pomodoro' && elapsedMs.value >= targetMs.value) {
      finishSession(true)
    }
  }, 250)
}

function pauseTimer() {
  if (!isRunning.value) return
  if (startedAtMs.value !== null) {
    accumulatedMs.value += Math.max(0, Date.now() - startedAtMs.value)
  }
  startedAtMs.value = null
  isRunning.value = false
  stopTicker()
  void wakeLock.release()
}

function finishSession(completedCountdown = false) {
  if (isRunning.value && startedAtMs.value !== null) {
    accumulatedMs.value += Math.max(0, Date.now() - startedAtMs.value)
  }
  startedAtMs.value = null
  isRunning.value = false
  stopTicker()
  void wakeLock.release()

  const totalMinutes = Math.max(1, Math.round(accumulatedMs.value / 60000))
  let sessionsEarned = 0

  if (completedCountdown) {
    sessionsEarned = 1
  } else if (timerMode.value === 'pomodoro') {
    sessionsEarned =
      accumulatedMs.value >= targetMs.value * 0.8 || totalMinutes >= MIN_STOPWATCH_MINUTES_FOR_XP
        ? 1
        : 0
  } else {
    // Free stopwatch: 1 session if >= 10 min, plus extra session per 25 min block
    if (totalMinutes >= MIN_STOPWATCH_MINUTES_FOR_XP) {
      sessionsEarned = Math.max(1, Math.floor(totalMinutes / 25))
    }
  }

  playFocusCompleteSound()
  const xpEarned = sessionsEarned * props.task.focusXpPerSession
  finishedSummary.value = {
    minutes: totalMinutes,
    sessionsEarned,
    xpEarned,
  }
  sessionFinished.value = true

  emit('complete', {
    taskId: props.task.id,
    minutes: totalMinutes,
    sessionsEarned,
  })
}

function resetForAnother() {
  accumulatedMs.value = 0
  startedAtMs.value = null
  hasStarted.value = false
  sessionFinished.value = false
  finishedSummary.value = null
}

function handleCancel() {
  stopTicker()
  void wakeLock.release()
  emit('close')
}

onUnmounted(() => {
  stopTicker()
  void wakeLock.release()
})

const ringCircumference = 2 * Math.PI * 110
const ringOffset = computed(() => ringCircumference * (1 - progressRatio.value))
</script>

<template>
  <div class="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-zinc-100">
    <div class="safe-top-lg mx-auto flex h-full w-full max-w-md flex-col justify-between px-5 pb-6">
      <!-- Top Bar -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
            :class="CATEGORY_META[task.category].badgeClass"
          >
            <span class="h-1.5 w-1.5 rounded-full" :class="CATEGORY_META[task.category].dotClass" />
            {{ CATEGORY_META[task.category].label }}
          </span>

          <span
            v-if="wakeLock.isActive.value"
            class="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300"
          >
            <Smartphone class="h-3 w-3" />
            Pantalla activa
          </span>
        </div>

        <button
          type="button"
          class="rounded-full border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-zinc-100"
          aria-label="Cerrar Modo Focus"
          @click="handleCancel"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Center: Task Name & Big Clock -->
      <div class="flex flex-col items-center text-center">
        <p class="text-xs font-medium uppercase tracking-widest text-zinc-500">Modo Focus</p>
        <h1 class="mt-1 max-w-xs text-xl font-bold text-zinc-100">
          {{ task.title }}
        </h1>

        <!-- Mode Selector (locked once started) -->
        <div
          v-if="!hasStarted && !sessionFinished"
          class="mt-4 flex flex-col items-center gap-3"
        >
          <div class="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors"
              :class="
                timerMode === 'pomodoro'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              "
              @click="timerMode = 'pomodoro'"
            >
              Pomodoro
            </button>
            <button
              type="button"
              class="rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors"
              :class="
                timerMode === 'stopwatch'
                  ? 'bg-sky-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              "
              @click="timerMode = 'stopwatch'"
            >
              Cronómetro libre
            </button>
          </div>

          <div v-if="timerMode === 'pomodoro'" class="flex items-center gap-2">
            <button
              v-for="m in presets"
              :key="m"
              type="button"
              class="rounded-full border px-3 py-1 text-xs font-medium tabular-nums transition-colors"
              :class="
                selectedMinutes === m
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700'
              "
              @click="selectedMinutes = m"
            >
              {{ m }}m
            </button>
          </div>
          <p v-else class="text-xs text-zinc-500">
            Acredita +{{ task.focusXpPerSession }} XP a partir de {{ MIN_STOPWATCH_MINUTES_FOR_XP }} min
          </p>
        </div>

        <!-- Circular Clock -->
        <div v-if="!sessionFinished" class="relative my-8 flex h-64 w-64 items-center justify-center">
          <svg class="h-full w-full -rotate-90" viewBox="0 0 240 240">
            <circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke="currentColor"
              class="text-zinc-900"
              stroke-width="8"
            />
            <circle
              cx="120"
              cy="120"
              r="110"
              fill="none"
              stroke="currentColor"
              :class="timerMode === 'pomodoro' ? 'text-emerald-400' : 'text-sky-400'"
              stroke-width="8"
              stroke-linecap="round"
              :stroke-dasharray="ringCircumference"
              :stroke-dashoffset="ringOffset"
              class="transition-all duration-300"
            />
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center">
            <span class="text-6xl font-bold tracking-tight text-zinc-50 tabular-nums">
              {{ formattedClock }}
            </span>
            <span class="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <Zap class="h-3.5 w-3.5" />
              +{{ task.focusXpPerSession }} XP / sesión
            </span>
          </div>
        </div>

        <!-- Session Complete Card -->
        <div
          v-else-if="finishedSummary"
          class="my-8 w-full rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center"
        >
          <CheckCircle2 class="mx-auto h-12 w-12 text-emerald-400" />
          <h2 class="mt-3 text-lg font-bold text-zinc-100">¡Sesión registrada!</h2>
          <p class="mt-1 text-sm text-zinc-300">
            Invertiste <strong>{{ finishedSummary.minutes }} min</strong> en esta tarea.
          </p>
          <div
            v-if="finishedSummary.xpEarned > 0"
            class="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-4 py-1.5 text-sm font-bold text-emerald-300"
          >
            <Zap class="h-4 w-4" />
            +{{ finishedSummary.xpEarned }} XP acreditados
          </div>
          <p v-else class="mt-2 text-xs text-zinc-400">
            Tiempo sumado a tus estadísticas (se requieren {{ MIN_STOPWATCH_MINUTES_FOR_XP }}+ min para bloque XP).
          </p>
        </div>
      </div>

      <!-- Bottom Controls -->
      <div class="space-y-3">
        <template v-if="!sessionFinished">
          <div class="flex items-center gap-3">
            <button
              v-if="!isRunning"
              type="button"
              class="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-4 text-base font-bold text-zinc-950 transition-colors hover:bg-emerald-400 active:scale-[0.99]"
              @click="startTimer"
            >
              <Play class="h-5 w-5 fill-current" />
              {{ hasStarted ? 'Reanudar' : 'Iniciar Focus' }}
            </button>

            <button
              v-else
              type="button"
              class="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-400 py-4 text-base font-bold text-zinc-950 transition-colors hover:bg-amber-300 active:scale-[0.99]"
              @click="pauseTimer"
            >
              <Pause class="h-5 w-5 fill-current" />
              Pausar
            </button>
          </div>

          <div v-if="hasStarted" class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/15 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/25"
              @click="finishSession(false)"
            >
              <Square class="h-4 w-4 fill-current" />
              Terminar sesión
            </button>

            <button
              type="button"
              class="flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 py-3 text-sm font-medium text-zinc-400 hover:text-zinc-200"
              @click="handleCancel"
            >
              Cancelar
            </button>
          </div>
        </template>

        <template v-else>
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="flex items-center justify-center gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 py-3.5 text-sm font-semibold text-zinc-200 hover:bg-zinc-800"
              @click="resetForAnother"
            >
              <RotateCcw class="h-4 w-4" />
              Otra sesión
            </button>
            <button
              type="button"
              class="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 py-3.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
              @click="emit('close')"
            >
              Volver a Hoy
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
