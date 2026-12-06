<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Plus,
  Shield,
  Trash2,
} from 'lucide-vue-next'
import {
  CATEGORIES,
  CATEGORY_META,
  DEFAULT_FOCUS_MINUTES,
  DEFAULT_FOCUS_SESSION_XP,
  DIFFICULTY_META,
  MAX_ESSENTIAL_HABITS,
  SLOT_META,
  TIME_SLOTS,
  type Category,
  type Difficulty,
  type HabitTemplate,
  type Reward,
  type TaskMode,
  type TimeSlot,
} from '../types/models'
import { addDays, getDateRange, getTodayKey } from '../utils/dates'
import { useAppStore } from '../stores/useAppStore'

const store = useAppStore()
const step = ref<1 | 2 | 3>(1)

// Step 1: Season
const today = getTodayKey()
const seasonName = ref('Mi Rutina Diaria')
const startDate = ref(today)
const endDate = ref(addDays(today, 29))

const totalDays = computed(() => getDateRange(startDate.value, endDate.value).length)

// Step 2: Starter habits
type DraftHabit = Omit<HabitTemplate, 'id'>
const habits = ref<DraftHabit[]>([
  {
    title: 'Entrenar o caminar 30 min',
    slot: 'morning',
    category: 'physical',
    difficulty: 'medium',
    mode: 'check',
    focusXpPerSession: DEFAULT_FOCUS_SESSION_XP,
    defaultFocusMinutes: DEFAULT_FOCUS_MINUTES,
    isEssential: true,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    active: true,
  },
  {
    title: 'Avanzar en mi proyecto personal',
    slot: 'afternoon',
    category: 'project',
    difficulty: 'medium',
    mode: 'focus',
    focusXpPerSession: DEFAULT_FOCUS_SESSION_XP,
    defaultFocusMinutes: 25,
    isEssential: true,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    active: true,
  },
  {
    title: 'Leer 20 min / ordenar espacio',
    slot: 'evening',
    category: 'personal',
    difficulty: 'easy',
    mode: 'check',
    focusXpPerSession: DEFAULT_FOCUS_SESSION_XP,
    defaultFocusMinutes: DEFAULT_FOCUS_MINUTES,
    isEssential: false,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    active: true,
  },
])

const newHabitTitle = ref('')
const newHabitSlot = ref<TimeSlot>('morning')
const newHabitCategory = ref<Category>('physical')
const newHabitDifficulty = ref<Difficulty>('medium')
const newHabitMode = ref<TaskMode>('check')
const newHabitEssential = ref(false)

const essentialCount = computed(() => habits.value.filter((h) => h.isEssential).length)

function toggleDraftEssential(idx: number) {
  const h = habits.value[idx]
  if (!h.isEssential && essentialCount.value >= MAX_ESSENTIAL_HABITS) return
  h.isEssential = !h.isEssential
}

function addDraftHabit() {
  if (!newHabitTitle.value.trim()) return
  const canEssential = newHabitEssential.value && essentialCount.value < MAX_ESSENTIAL_HABITS
  habits.value.push({
    title: newHabitTitle.value.trim(),
    slot: newHabitSlot.value,
    category: newHabitCategory.value,
    difficulty: newHabitDifficulty.value,
    mode: newHabitMode.value,
    focusXpPerSession: DEFAULT_FOCUS_SESSION_XP,
    defaultFocusMinutes: DEFAULT_FOCUS_MINUTES,
    isEssential: canEssential,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    active: true,
  })
  newHabitTitle.value = ''
  newHabitEssential.value = false
}

function removeDraftHabit(idx: number) {
  habits.value.splice(idx, 1)
}

// Step 3: Starter rewards
type DraftReward = Omit<Reward, 'id'>
const rewards = ref<DraftReward[]>([
  {
    title: 'Pedir mi comida favorita',
    description: 'Cena o antojo especial sin culpas',
    costXp: 150,
  },
  {
    title: 'Tarde libre de videojuegos / serie',
    description: 'Maratón relajado de 2–3 horas',
    costXp: 100,
  },
  {
    title: 'Comprar un libro o accesorio',
    description: 'Pequeño gusto personal',
    costXp: 300,
  },
])

const newRewardTitle = ref('')
const newRewardDesc = ref('')
const newRewardCost = ref(100)

function addDraftReward() {
  if (!newRewardTitle.value.trim()) return
  rewards.value.push({
    title: newRewardTitle.value.trim(),
    description: newRewardDesc.value.trim() || 'Recompensa personal',
    costXp: Math.max(10, Number(newRewardCost.value) || 100),
  })
  newRewardTitle.value = ''
  newRewardDesc.value = ''
  newRewardCost.value = 100
}

function removeDraftReward(idx: number) {
  rewards.value.splice(idx, 1)
}

function finishOnboarding() {
  if (!seasonName.value.trim() || totalDays.value <= 0) return
  store.completeOnboarding({
    season: {
      name: seasonName.value.trim(),
      startDate: startDate.value,
      endDate: endDate.value,
    },
    habits: habits.value,
    rewards: rewards.value,
  })
}
</script>

<template>
  <div class="safe-top-lg mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-6">
    <!-- Brand & Step indicator -->
    <div class="mb-6">
      <div class="mb-3 flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <img
            src="/pwa-192x192.png"
            alt="DayFlow logo"
            class="h-10 w-10 rounded-xl shadow-sm"
          />
          <div>
            <h1 class="text-base font-bold tracking-tight text-zinc-100">DayFlow</h1>
            <p class="text-[11px] text-zinc-400">Tus actividades, rutinas y hábitos diarios</p>
          </div>
        </div>
        <span class="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-400">
          Paso {{ step }} de 3
        </span>
      </div>

      <div class="grid grid-cols-3 gap-1.5">
        <div
          v-for="n in 3"
          :key="n"
          class="h-1.5 rounded-full transition-colors"
          :class="n <= step ? 'bg-emerald-500' : 'bg-zinc-800'"
        />
      </div>
    </div>

    <!-- Step 1: Season -->
    <div v-if="step === 1" class="flex-1 space-y-5">
      <div>
        <h2 class="text-xl font-bold text-zinc-100">Define tu periodo</h2>
        <p class="mt-1 text-sm text-zinc-400">
          Usaremos estas fechas para construir tu mapa de calor y métricas diarias. Todo se guarda 100% en tu dispositivo.
        </p>
      </div>

      <div class="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div>
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Nombre del periodo o meta</label>
          <input
            v-model="seasonName"
            type="text"
            placeholder="Ej. Enero Productivo o Rutina 2026"
            class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="min-w-0">
            <label class="mb-1.5 block text-xs font-medium text-zinc-400">Fecha de inicio</label>
            <input
              v-model="startDate"
              type="date"
              class="block w-full min-w-0 max-w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1.5 block text-xs font-medium text-zinc-400">Fecha de fin</label>
            <input
              v-model="endDate"
              type="date"
              :min="startDate"
              class="block w-full min-w-0 max-w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div class="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          <template v-if="totalDays > 0">
            Duración total: <strong class="font-semibold">{{ totalDays }} días</strong> en tu mapa de calor.
          </template>
          <template v-else>
            La fecha de fin debe ser igual o posterior a la de inicio.
          </template>
        </div>
      </div>
    </div>

    <!-- Step 2: Base Habits -->
    <div v-else-if="step === 2" class="flex-1 space-y-4">
      <div>
        <h2 class="text-xl font-bold text-zinc-100">Tus hábitos base</h2>
        <p class="mt-1 text-sm text-zinc-400">
          Aparecerán cada día automáticamente. Marca hasta {{ MAX_ESSENTIAL_HABITS }} como
          <span class="font-medium text-amber-300">Esenciales</span> para proteger tu racha diaria.
        </p>
      </div>

      <div class="flex items-center justify-between text-xs text-zinc-400">
        <span>Hábitos configurados ({{ habits.length }})</span>
        <span class="inline-flex items-center gap-1 font-medium text-amber-300">
          <Shield class="h-3.5 w-3.5" />
          {{ essentialCount }}/{{ MAX_ESSENTIAL_HABITS }} Esenciales
        </span>
      </div>

      <div class="space-y-2">
        <div
          v-for="(h, idx) in habits"
          :key="idx"
          class="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-zinc-100">{{ h.title }}</p>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="rounded-full border px-2 py-0.5" :class="CATEGORY_META[h.category].badgeClass">
                {{ CATEGORY_META[h.category].label }}
              </span>
              <span class="text-zinc-400">{{ SLOT_META[h.slot].label }}</span>
              <span class="text-emerald-400">
                {{ h.mode === 'focus' ? `+${h.focusXpPerSession} XP/sesión` : `+${DIFFICULTY_META[h.difficulty].xp} XP` }}
              </span>
            </div>
          </div>

          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors"
            :class="
              h.isEssential
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
            "
            @click="toggleDraftEssential(idx)"
          >
            <Shield class="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            class="rounded-xl p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
            @click="removeDraftHabit(idx)"
          >
            <Trash2 class="h-4 w-4" />
          </button>
        </div>
      </div>

      <!-- Quick add habit -->
      <div class="space-y-2.5 rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/40 p-3.5">
        <p class="text-xs font-medium text-zinc-300">Agregar otro hábito</p>
        <input
          v-model="newHabitTitle"
          type="text"
          placeholder="Ej. Estirar 10 minutos"
          class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <div class="grid grid-cols-3 gap-1.5">
          <select
            v-model="newHabitSlot"
            class="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-zinc-200"
          >
            <option v-for="s in TIME_SLOTS" :key="s" :value="s">{{ SLOT_META[s].label }}</option>
          </select>
          <select
            v-model="newHabitCategory"
            class="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-zinc-200"
          >
            <option v-for="c in CATEGORIES" :key="c" :value="c">{{ CATEGORY_META[c].label }}</option>
          </select>
          <select
            v-model="newHabitMode"
            class="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-zinc-200"
          >
            <option value="check">Check</option>
            <option value="focus">Focus</option>
          </select>
        </div>
        <div class="flex items-center justify-between gap-2">
          <label class="flex items-center gap-1.5 text-xs text-zinc-400">
            <input
              v-model="newHabitEssential"
              type="checkbox"
              :disabled="essentialCount >= MAX_ESSENTIAL_HABITS"
              class="rounded border-zinc-700 bg-zinc-950 accent-amber-400"
            />
            Marcar como Esencial
          </label>
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            @click="addDraftHabit"
          >
            <Plus class="h-3.5 w-3.5" />
            Añadir
          </button>
        </div>
      </div>
    </div>

    <!-- Step 3: Starter Rewards -->
    <div v-else class="flex-1 space-y-4">
      <div>
        <h2 class="text-xl font-bold text-zinc-100">Tu tienda de recompensas</h2>
        <p class="mt-1 text-sm text-zinc-400">
          Canjea los XP que ganes por premios que realmente disfrutes. Podrás editarlos cuando quieras.
        </p>
      </div>

      <div class="space-y-2">
        <div
          v-for="(r, idx) in rewards"
          :key="idx"
          class="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <Gift class="h-4 w-4 shrink-0 text-emerald-400" />
              <p class="truncate text-sm font-medium text-zinc-100">{{ r.title }}</p>
            </div>
            <p class="mt-0.5 truncate text-xs text-zinc-400">{{ r.description }}</p>
          </div>
          <span class="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 tabular-nums">
            {{ r.costXp }} XP
          </span>
          <button
            type="button"
            class="rounded-xl p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
            @click="removeDraftReward(idx)"
          >
            <Trash2 class="h-4 w-4" />
          </button>
        </div>
      </div>

      <div class="space-y-2.5 rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/40 p-3.5">
        <p class="text-xs font-medium text-zinc-300">Agregar recompensa</p>
        <input
          v-model="newRewardTitle"
          type="text"
          placeholder="Ej. Café especial o postre"
          class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <div class="grid grid-cols-3 gap-2">
          <input
            v-model="newRewardDesc"
            type="text"
            placeholder="Descripción breve"
            class="col-span-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500"
          />
          <input
            v-model.number="newRewardCost"
            type="number"
            min="10"
            step="10"
            placeholder="XP"
            class="rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100"
          />
        </div>
        <div class="flex justify-end">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            @click="addDraftReward"
          >
            <Plus class="h-3.5 w-3.5" />
            Añadir premio
          </button>
        </div>
      </div>
    </div>

    <!-- Footer navigation -->
    <div class="mt-6 flex items-center gap-3 pt-2">
      <button
        v-if="step > 1"
        type="button"
        class="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
        @click="step = (step - 1) as 1 | 2 | 3"
      >
        <ArrowLeft class="h-4 w-4" />
        Atrás
      </button>

      <button
        v-if="step < 3"
        type="button"
        :disabled="step === 1 && (!seasonName.trim() || totalDays <= 0)"
        class="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
        @click="step = (step + 1) as 1 | 2 | 3"
      >
        Continuar
        <ArrowRight class="h-4 w-4" />
      </button>

      <button
        v-else
        type="button"
        class="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
        @click="finishOnboarding"
      >
        <Check class="h-4 w-4" />
        Empezar con DayFlow
      </button>
    </div>
  </div>
</template>
