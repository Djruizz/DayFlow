<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import {
  CATEGORIES,
  CATEGORY_META,
  DEFAULT_FOCUS_MINUTES,
  DEFAULT_FOCUS_SESSION_XP,
  DIFFICULTY_META,
  SLOT_META,
  TIME_SLOTS,
  type Category,
  type Difficulty,
  type PlannedTask,
  type TaskDestination,
  type TaskMode,
  type TimeSlot,
} from '../types/models'

const props = withDefaults(
  defineProps<{
    initialDestination?: TaskDestination
    editingTask?: PlannedTask | null
  }>(),
  {
    initialDestination: 'today',
    editingTask: null,
  },
)

const emit = defineEmits<{
  (e: 'close'): void
  (
    e: 'submit',
    payload: {
      title: string
      destination: TaskDestination
      slot?: TimeSlot
      category: Category
      difficulty: Difficulty
      mode: TaskMode
      focusXpPerSession: number
      defaultFocusMinutes: number
    },
  ): void
}>()

const destination = ref<TaskDestination>(props.initialDestination)
const title = ref(props.editingTask?.title ?? '')
const slot = ref<TimeSlot | undefined>(
  props.editingTask
    ? props.editingTask.slot
    : props.initialDestination === 'later'
      ? undefined
      : 'morning',
)
const category = ref<Category>(props.editingTask?.category ?? 'project')
const difficulty = ref<Difficulty>(props.editingTask?.difficulty ?? 'medium')
const mode = ref<TaskMode>(props.editingTask?.mode ?? 'check')
const focusXpPerSession = ref(
  props.editingTask?.focusXpPerSession ?? DEFAULT_FOCUS_SESSION_XP,
)
const defaultFocusMinutes = ref(
  props.editingTask?.defaultFocusMinutes ?? DEFAULT_FOCUS_MINUTES,
)

watch(destination, (next) => {
  if ((next === 'today' || next === 'tomorrow') && !slot.value) {
    slot.value = 'morning'
  }
})

const destinationOptions: { id: TaskDestination; label: string }[] = [
  { id: 'today', label: 'Hoy' },
  { id: 'tomorrow', label: 'Mañana' },
  { id: 'later', label: 'Para después' },
]

const submitLabel = computed(() => {
  if (props.editingTask) return 'Guardar cambios'
  if (destination.value === 'today') return 'Agregar a Hoy'
  if (destination.value === 'tomorrow') return 'Planear para Mañana'
  return 'Guardar en Para después'
})

function handleSubmit() {
  if (!title.value.trim()) return
  const finalSlot =
    destination.value === 'later' ? slot.value : (slot.value ?? 'morning')
  emit('submit', {
    title: title.value.trim(),
    destination: destination.value,
    slot: finalSlot,
    category: category.value,
    difficulty: difficulty.value,
    mode: mode.value,
    focusXpPerSession: focusXpPerSession.value,
    defaultFocusMinutes: defaultFocusMinutes.value,
  })
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    @click.self="emit('close')"
  >
    <div
      class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl"
    >
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h2 class="text-base font-semibold text-zinc-100">
            {{ editingTask ? 'Editar tarea puntual' : 'Nueva tarea puntual' }}
          </h2>
          <p class="text-xs text-zinc-400">
            Actividad única · elige cuándo realizarla
          </p>
        </div>
        <button
          type="button"
          class="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Nombre</label>
          <input
            v-model="title"
            type="text"
            required
            autofocus
            placeholder="Ej. Terminar módulo de pruebas"
            class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <!-- Destino -->
        <div>
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Destino</label>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="opt in destinationOptions"
              :key="opt.id"
              type="button"
              class="rounded-xl border px-2 py-2 text-xs font-semibold transition-colors"
              :class="
                destination === opt.id
                  ? opt.id === 'today'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : opt.id === 'tomorrow'
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-violet-500 bg-violet-500/15 text-violet-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
              "
              @click="destination = opt.id"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <!-- Franja -->
        <div>
          <div class="mb-1.5 flex items-center justify-between">
            <label class="text-xs font-medium text-zinc-400">Franja horaria</label>
            <span v-if="destination === 'later'" class="text-[11px] text-zinc-500">
              Opcional en Para después
            </span>
          </div>
          <div
            class="grid gap-2"
            :class="destination === 'later' ? 'grid-cols-4' : 'grid-cols-3'"
          >
            <button
              v-for="s in TIME_SLOTS"
              :key="s"
              type="button"
              class="rounded-xl border px-2 py-2 text-xs font-medium transition-colors"
              :class="
                slot === s
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
              "
              @click="slot = s"
            >
              {{ SLOT_META[s].label }}
            </button>

            <button
              v-if="destination === 'later'"
              type="button"
              class="rounded-xl border px-2 py-2 text-[11px] font-medium transition-colors"
              :class="
                slot === undefined
                  ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
              "
              @click="slot = undefined"
            >
              Sin franja
            </button>
          </div>
        </div>

        <!-- Categoría -->
        <div>
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Categoría</label>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="c in CATEGORIES"
              :key="c"
              type="button"
              class="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
              :class="
                category === c
                  ? CATEGORY_META[c].badgeClass
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
              "
              @click="category = c"
            >
              <span class="h-2 w-2 rounded-full" :class="CATEGORY_META[c].dotClass" />
              {{ CATEGORY_META[c].label }}
            </button>
          </div>
        </div>

        <!-- Modo -->
        <div>
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Modo de progreso</label>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
              :class="
                mode === 'check'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              "
              @click="mode = 'check'"
            >
              Acción directa (1 toque)
            </button>
            <button
              type="button"
              class="rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
              :class="
                mode === 'focus'
                  ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              "
              @click="mode = 'focus'"
            >
              Sesiones Focus
            </button>
          </div>
        </div>

        <!-- Dificultad o configuración Focus -->
        <div v-if="mode === 'check'">
          <label class="mb-1.5 block text-xs font-medium text-zinc-400">Dificultad (XP)</label>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="(meta, key) in DIFFICULTY_META"
              :key="key"
              type="button"
              class="rounded-xl border px-2 py-2 text-xs font-medium transition-colors"
              :class="
                difficulty === key
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              "
              @click="difficulty = key"
            >
              {{ meta.label }} · +{{ meta.xp }}
            </button>
          </div>
        </div>

        <div v-else class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-zinc-400">XP por sesión</label>
            <input
              v-model.number="focusXpPerSession"
              type="number"
              min="5"
              max="200"
              step="5"
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-zinc-400">Minutos/bloque</label>
            <input
              v-model.number="defaultFocusMinutes"
              type="number"
              min="5"
              max="120"
              step="5"
              class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
          </div>
        </div>

        <button
          type="submit"
          class="w-full rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 active:scale-[0.99]"
        >
          {{ submitLabel }}
        </button>
      </form>
    </div>
  </div>
</template>
