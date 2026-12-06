<script setup lang="ts">
import { ref } from 'vue'
import {
  Calendar,
  Download,
  Edit3,
  Plus,
  Shield,
  Trash2,
  Upload,
  X,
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
  WEEKDAYS_SHORT,
  type Category,
  type Difficulty,
  type HabitTemplate,
  type TaskMode,
  type TimeSlot,
} from '../types/models'
import { getTodayKey } from '../utils/dates'
import { useAppStore } from '../stores/useAppStore'

const store = useAppStore()

// Season form
const seasonName = ref(store.state.season.name)
const startDate = ref(store.state.season.startDate)
const endDate = ref(store.state.season.endDate)

function saveSeason() {
  if (!seasonName.value.trim() || !startDate.value || !endDate.value) return
  if (endDate.value < startDate.value) {
    store.showToast('La fecha de fin debe ser posterior al inicio', 'rose')
    return
  }
  store.updateSeason({
    name: seasonName.value.trim(),
    startDate: startDate.value,
    endDate: endDate.value,
  })
}

// Habit modal form
const showHabitModal = ref(false)
const editingHabitId = ref<string | null>(null)
const habitError = ref('')
const hTitle = ref('')
const hSlot = ref<TimeSlot>('morning')
const hCategory = ref<Category>('physical')
const hDifficulty = ref<Difficulty>('medium')
const hMode = ref<TaskMode>('check')
const hFocusXp = ref(DEFAULT_FOCUS_SESSION_XP)
const hFocusMins = ref(DEFAULT_FOCUS_MINUTES)
const hEssential = ref(false)
const hDays = ref<number[]>([0, 1, 2, 3, 4, 5, 6])

function openCreateHabit() {
  editingHabitId.value = null
  habitError.value = ''
  hTitle.value = ''
  hSlot.value = 'morning'
  hCategory.value = 'physical'
  hDifficulty.value = 'medium'
  hMode.value = 'check'
  hFocusXp.value = DEFAULT_FOCUS_SESSION_XP
  hFocusMins.value = DEFAULT_FOCUS_MINUTES
  hEssential.value = false
  hDays.value = [0, 1, 2, 3, 4, 5, 6]
  showHabitModal.value = true
}

function openEditHabit(h: HabitTemplate) {
  editingHabitId.value = h.id
  habitError.value = ''
  hTitle.value = h.title
  hSlot.value = h.slot
  hCategory.value = h.category
  hDifficulty.value = h.difficulty
  hMode.value = h.mode
  hFocusXp.value = h.focusXpPerSession
  hFocusMins.value = h.defaultFocusMinutes
  hEssential.value = h.isEssential
  hDays.value = [...h.daysOfWeek]
  showHabitModal.value = true
}

function toggleWeekday(dayNum: number) {
  if (hDays.value.includes(dayNum)) {
    if (hDays.value.length === 1) return // Keep at least 1 day
    hDays.value = hDays.value.filter((d) => d !== dayNum)
  } else {
    hDays.value = [...hDays.value, dayNum]
  }
}

function saveHabit() {
  if (!hTitle.value.trim()) return
  const payload = {
    title: hTitle.value.trim(),
    slot: hSlot.value,
    category: hCategory.value,
    difficulty: hDifficulty.value,
    mode: hMode.value,
    focusXpPerSession: Math.max(5, Number(hFocusXp.value) || DEFAULT_FOCUS_SESSION_XP),
    defaultFocusMinutes: Math.max(5, Number(hFocusMins.value) || DEFAULT_FOCUS_MINUTES),
    isEssential: hEssential.value,
    daysOfWeek: [...hDays.value],
    active: true,
  }

  const res = editingHabitId.value
    ? store.updateHabit(editingHabitId.value, payload)
    : store.addHabit(payload)

  if (!res.ok) {
    habitError.value = res.error ?? 'Error al guardar hábito'
    return
  }
  showHabitModal.value = false
}

function formatHabitDays(days: number[]): string {
  if (days.length === 7) return 'Todos los días'
  return WEEKDAYS_SHORT.filter((w) => days.includes(w.value))
    .map((w) => w.label)
    .join(' · ')
}

// Backup export / import
const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingImportJson = ref<string | null>(null)
const importError = ref('')

function handleExport() {
  const json = store.exportBackup()
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `dayflow-backup-${getTodayKey()}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  store.showToast('Respaldo descargado', 'emerald')
}

function triggerImportPicker() {
  importError.value = ''
  fileInputRef.value?.click()
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    pendingImportJson.value = String(reader.result || '')
    input.value = ''
  }
  reader.readAsText(file)
}

function confirmImport() {
  if (!pendingImportJson.value) return
  const res = store.importBackup(pendingImportJson.value)
  if (!res.ok) {
    importError.value = res.error ?? 'Archivo inválido.'
    pendingImportJson.value = null
    return
  }
  seasonName.value = store.state.season.name
  startDate.value = store.state.season.startDate
  endDate.value = store.state.season.endDate
  pendingImportJson.value = null
}
</script>

<template>
  <div class="space-y-5 pb-28">
    <header class="px-1">
      <h1 class="text-xl font-bold text-zinc-100">Configuración</h1>
      <p class="mt-0.5 text-xs text-zinc-400">Periodo, hábitos base y respaldo local</p>
    </header>

    <!-- Season Settings -->
    <section class="space-y-3 rounded-3xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      <div class="flex items-center gap-2">
        <Calendar class="h-4 w-4 text-emerald-400" />
        <h2 class="text-sm font-semibold text-zinc-100">Datos del periodo</h2>
      </div>

      <div class="space-y-3">
        <div>
          <label class="mb-1 block text-xs text-zinc-400">Nombre</label>
          <input
            v-model="seasonName"
            type="text"
            class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div class="min-w-0">
            <label class="mb-1 block text-xs text-zinc-400">Inicio</label>
            <input
              v-model="startDate"
              type="date"
              class="block w-full min-w-0 max-w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100"
            />
          </div>
          <div class="min-w-0">
            <label class="mb-1 block text-xs text-zinc-400">Fin</label>
            <input
              v-model="endDate"
              type="date"
              :min="startDate"
              class="block w-full min-w-0 max-w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100"
            />
          </div>
        </div>
        <button
          type="button"
          class="w-full rounded-xl bg-zinc-800 py-2.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
          @click="saveSeason"
        >
          Guardar periodo
        </button>
      </div>
    </section>

    <!-- Base Habits Manager -->
    <section class="space-y-3 rounded-3xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-zinc-100">Hábitos base</h2>
          <p class="text-[11px] text-zinc-400">
            Esenciales activos: {{ store.activeEssentialHabitsCount }}/{{ MAX_ESSENTIAL_HABITS }}
          </p>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          @click="openCreateHabit"
        >
          <Plus class="h-3.5 w-3.5" />
          Nuevo
        </button>
      </div>

      <div
        v-if="store.state.habits.length === 0"
        class="rounded-2xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500"
      >
        No hay hábitos recurrentes configurados.
      </div>

      <div v-else class="space-y-2">
        <div
          v-for="habit in store.state.habits"
          :key="habit.id"
          class="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5">
              <p class="truncate text-sm font-medium text-zinc-100">{{ habit.title }}</p>
              <Shield v-if="habit.isEssential" class="h-3.5 w-3.5 shrink-0 text-amber-400" />
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
              <span class="rounded-full border px-2 py-0.5" :class="CATEGORY_META[habit.category].badgeClass">
                {{ CATEGORY_META[habit.category].label }}
              </span>
              <span>{{ SLOT_META[habit.slot].label }}</span>
              <span>· {{ formatHabitDays(habit.daysOfWeek) }}</span>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <button
              type="button"
              class="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              @click="openEditHabit(habit)"
            >
              <Edit3 class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
              @click="store.deleteHabit(habit.id)"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Local Backup -->
    <section class="space-y-3 rounded-3xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      <div>
        <h2 class="text-sm font-semibold text-zinc-100">Respaldo de datos (100% local)</h2>
        <p class="mt-0.5 text-xs text-zinc-400">
          Exporta todo tu progreso a un archivo JSON o restáuralo en otro dispositivo.
        </p>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          @click="handleExport"
        >
          <Download class="h-4 w-4 text-emerald-400" />
          Exportar respaldo
        </button>

        <button
          type="button"
          class="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          @click="triggerImportPicker"
        >
          <Upload class="h-4 w-4 text-sky-400" />
          Importar respaldo
        </button>
      </div>

      <input
        ref="fileInputRef"
        type="file"
        accept="application/json,.json"
        class="hidden"
        @change="handleFileChange"
      />

      <p v-if="importError" class="text-xs text-rose-400">{{ importError }}</p>
    </section>

    <!-- Confirm Import Modal -->
    <div
      v-if="pendingImportJson"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      @click.self="pendingImportJson = null"
    >
      <div class="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <h3 class="text-base font-bold text-zinc-100">Restaurar respaldo</h3>
        <p class="mt-1.5 text-xs text-zinc-400">
          Esto reemplazará todos los datos actuales en este navegador por los del archivo seleccionado.
        </p>
        <div class="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            class="rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-300"
            @click="pendingImportJson = null"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950"
            @click="confirmImport"
          >
            Restaurar
          </button>
        </div>
      </div>
    </div>

    <!-- Habit Modal -->
    <div
      v-if="showHabitModal"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      @click.self="showHabitModal = false"
    >
      <div class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl">
        <div class="mb-4 flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100">
            {{ editingHabitId ? 'Editar hábito base' : 'Nuevo hábito base' }}
          </h3>
          <button
            type="button"
            class="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            @click="showHabitModal = false"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="saveHabit">
          <div>
            <label class="mb-1 block text-xs text-zinc-400">Nombre</label>
            <input
              v-model="hTitle"
              type="text"
              required
              placeholder="Ej. Correr 25 min"
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs text-zinc-400">Franja</label>
              <select
                v-model="hSlot"
                class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              >
                <option v-for="s in TIME_SLOTS" :key="s" :value="s">{{ SLOT_META[s].label }}</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-xs text-zinc-400">Categoría</label>
              <select
                v-model="hCategory"
                class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              >
                <option v-for="c in CATEGORIES" :key="c" :value="c">{{ CATEGORY_META[c].label }}</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-xl border px-3 py-2 text-xs font-medium"
              :class="hMode === 'check' ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-zinc-800 bg-zinc-950 text-zinc-400'"
              @click="hMode = 'check'"
            >
              Acción directa
            </button>
            <button
              type="button"
              class="rounded-xl border px-3 py-2 text-xs font-medium"
              :class="hMode === 'focus' ? 'border-sky-500 bg-sky-500/15 text-sky-300' : 'border-zinc-800 bg-zinc-950 text-zinc-400'"
              @click="hMode = 'focus'"
            >
              Sesiones Focus
            </button>
          </div>

          <div v-if="hMode === 'check'" class="grid grid-cols-3 gap-2">
            <button
              v-for="(meta, key) in DIFFICULTY_META"
              :key="key"
              type="button"
              class="rounded-xl border px-2 py-2 text-xs font-medium"
              :class="hDifficulty === key ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-zinc-800 bg-zinc-950 text-zinc-400'"
              @click="hDifficulty = key"
            >
              {{ meta.label }} · +{{ meta.xp }}
            </button>
          </div>

          <div v-else class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-xs text-zinc-400">XP por sesión</label>
              <input
                v-model.number="hFocusXp"
                type="number"
                min="5"
                step="5"
                class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs text-zinc-400">Minutos por bloque</label>
              <input
                v-model.number="hFocusMins"
                type="number"
                min="5"
                step="5"
                class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
              />
            </div>
          </div>

          <div>
            <div class="mb-1.5 flex items-center justify-between">
              <label class="text-xs text-zinc-400">Días de la semana</label>
              <button
                type="button"
                class="text-[11px] font-medium text-emerald-400 hover:underline"
                @click="hDays = [0, 1, 2, 3, 4, 5, 6]"
              >
                Todos
              </button>
            </div>
            <div class="grid grid-cols-7 gap-1.5">
              <button
                v-for="w in WEEKDAYS_SHORT"
                :key="w.value"
                type="button"
                class="rounded-lg border py-2 text-xs font-semibold transition-colors"
                :class="
                  hDays.includes(w.value)
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                "
                @click="toggleWeekday(w.value)"
              >
                {{ w.label }}
              </button>
            </div>
          </div>

          <label class="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-3">
            <div class="flex items-center gap-2">
              <Shield class="h-4 w-4 text-amber-400" />
              <div>
                <p class="text-xs font-semibold text-zinc-200">Hábito Esencial</p>
                <p class="text-[11px] text-zinc-500">Asegura tu racha diaria (máx. {{ MAX_ESSENTIAL_HABITS }})</p>
              </div>
            </div>
            <input
              v-model="hEssential"
              type="checkbox"
              class="h-4 w-4 accent-amber-400"
            />
          </label>

          <p v-if="habitError" class="text-xs text-rose-400">{{ habitError }}</p>

          <button
            type="submit"
            class="w-full rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            {{ editingHabitId ? 'Guardar cambios' : 'Crear hábito' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
