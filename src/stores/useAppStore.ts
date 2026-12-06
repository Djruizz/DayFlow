import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  BALANCE_BONUS_XP,
  DEFAULT_FOCUS_MINUTES,
  DEFAULT_FOCUS_SESSION_XP,
  DIFFICULTY_XP,
  MAX_ESSENTIAL_HABITS,
  type AppState,
  type AppTab,
  type Category,
  type DailyTask,
  type DayRecord,
  type Difficulty,
  type HabitTemplate,
  type PlannedTask,
  type Reward,
  type SeasonConfig,
  type TaskDestination,
  type TaskMode,
  type TimeSlot,
} from '../types/models'
import {
  buildDayFromHabits,
  calculateSeasonStats,
  calculateStreaks,
  calculateXpSummary,
  createDailyTaskFromHabit,
  createDailyTaskFromPlanned,
  createPlannedTaskFromDaily,
  getCompletedCategories,
  isTaskSatisfied,
  recalculateDayMetrics,
} from '../core/gamification'
import {
  exportBackupJson,
  loadState,
  parseAndValidateBackup,
  saveState,
} from '../core/storage'
import { addDays, compareDateKeys, generateId, getDayOfWeek, getTodayKey } from '../utils/dates'
import { useSoundAlert } from '../composables/useSoundAlert'

export interface ToastNotice {
  id: number
  text: string
  tone: 'emerald' | 'amber' | 'sky' | 'rose'
}

export interface PendingRollover {
  sourceDate: string
  tasks: DailyTask[]
}

export const useAppStore = defineStore('app', () => {
  const state = ref<AppState>(loadState())
  const todayKey = ref<string>(getTodayKey())
  const activeTab = ref<AppTab>('today')
  const activeFocusTaskId = ref<string | null>(null)
  const pendingRollover = ref<PendingRollover | null>(null)
  const toast = ref<ToastNotice | null>(null)

  const { playBonusPing } = useSoundAlert()
  let toastTimer: ReturnType<typeof setTimeout> | null = null

  function showToast(text: string, tone: ToastNotice['tone'] = 'emerald') {
    toast.value = { id: Date.now(), text, tone }
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toast.value = null
    }, 3200)
  }

  watch(
    state,
    (next) => {
      saveState(next)
    },
    { deep: true },
  )

  function ensureTodayReady(dateKey = getTodayKey()) {
    todayKey.value = dateKey
    if (!state.value.season.onboardingCompleted) return

    // Auto-close any previous unclosed days and inspect incomplete one-off tasks from the latest unclosed day
    const pastKeys = Object.keys(state.value.days)
      .filter((k) => compareDateKeys(k, dateKey) < 0)
      .sort(compareDateKeys)

    let latestUnclosedOneOffs: PendingRollover | null = null
    for (const pastKey of pastKeys) {
      const rec = state.value.days[pastKey]
      if (!rec.closed) {
        rec.closed = true
        const incompleteOneOffs = rec.tasks.filter(
          (t) => !t.habitId && !isTaskSatisfied(t),
        )
        if (incompleteOneOffs.length > 0) {
          latestUnclosedOneOffs = {
            sourceDate: pastKey,
            tasks: incompleteOneOffs,
          }
        }
      }
    }

    if (!state.value.days[dateKey]) {
      const promotedTomorrow = state.value.tomorrowTasks
      state.value.days[dateKey] = buildDayFromHabits(
        dateKey,
        state.value.habits,
        promotedTomorrow,
      )
      state.value.tomorrowTasks = []
      if (latestUnclosedOneOffs) {
        pendingRollover.value = latestUnclosedOneOffs
      }
    }

    state.value.lastActiveDate = dateKey
  }

  // Initialize immediately if already onboarded
  ensureTodayReady()

  const todayRecord = computed<DayRecord>(() => {
    const key = todayKey.value
    if (!state.value.days[key]) {
      return buildDayFromHabits(key, state.value.habits, [])
    }
    return state.value.days[key]
  })

  const completedCategoriesToday = computed(() =>
    getCompletedCategories(todayRecord.value.tasks),
  )

  const streakStats = computed(() =>
    calculateStreaks(state.value.days, todayKey.value),
  )

  const xpSummary = computed(() =>
    calculateXpSummary(state.value.days, state.value.redemptions),
  )

  const seasonStats = computed(() =>
    calculateSeasonStats(
      state.value.days,
      state.value.season.startDate,
      state.value.season.endDate,
    ),
  )

  const activeFocusTask = computed<DailyTask | null>(() => {
    if (!activeFocusTaskId.value) return null
    return (
      todayRecord.value.tasks.find((t) => t.id === activeFocusTaskId.value) ?? null
    )
  })

  const tomorrowKey = computed(() => addDays(todayKey.value, 1))

  const tomorrowBaseHabits = computed(() => {
    const weekday = getDayOfWeek(tomorrowKey.value)
    return state.value.habits.filter(
      (h) => h.active && h.daysOfWeek.includes(weekday),
    )
  })

  const tomorrowTasksCount = computed(() => state.value.tomorrowTasks.length)
  const laterTasksCount = computed(() => state.value.laterTasks.length)

  const activeEssentialHabitsCount = computed(
    () => state.value.habits.filter((h) => h.active && h.isEssential).length,
  )

  function updateTodayRecord(mutator: (day: DayRecord) => void) {
    ensureTodayReady(todayKey.value)
    const current = state.value.days[todayKey.value]
    const prevBalance = current.balanceBonusAwarded
    const prevShield = current.essentialShieldEarned

    mutator(current)
    const updated = recalculateDayMetrics(current)
    state.value.days[todayKey.value] = updated

    if (!prevBalance && updated.balanceBonusAwarded) {
      playBonusPing()
      showToast(`¡Bono de Equilibrio Diario! +${BALANCE_BONUS_XP} XP`, 'emerald')
    } else if (!prevShield && updated.essentialShieldEarned) {
      playBonusPing()
      showToast('¡Escudo de Racha asegurado hoy!', 'amber')
    }
  }

  function completeOnboarding(payload: {
    season: Omit<SeasonConfig, 'onboardingCompleted'>
    habits: Omit<HabitTemplate, 'id'>[]
    rewards: Omit<Reward, 'id'>[]
  }) {
    const today = getTodayKey()
    todayKey.value = today

    state.value.season = {
      ...payload.season,
      onboardingCompleted: true,
    }
    state.value.habits = payload.habits.map((h) => ({
      ...h,
      id: generateId('hab'),
    }))
    state.value.rewards = payload.rewards.map((r) => ({
      ...r,
      id: generateId('rew'),
    }))
    state.value.days = {
      [today]: buildDayFromHabits(today, state.value.habits, []),
    }
    state.value.tomorrowTasks = []
    state.value.laterTasks = []
    state.value.redemptions = []
    state.value.lastActiveDate = today
    activeTab.value = 'today'
    showToast('¡Todo listo en DayFlow! A por un gran día.', 'emerald')
  }

  function toggleTask(taskId: string) {
    updateTodayRecord((day) => {
      const task = day.tasks.find((t) => t.id === taskId)
      if (!task) return
      task.completed = !task.completed
      task.completedAt = task.completed ? new Date().toISOString() : undefined
    })
  }

  interface OneOffTaskPayload {
    title: string
    destination?: TaskDestination
    slot?: TimeSlot
    category: Category
    difficulty: Difficulty
    mode: TaskMode
    focusXpPerSession?: number
    defaultFocusMinutes?: number
    isEssential?: boolean
  }

  function addOneOffTask(payload: OneOffTaskPayload) {
    const destination = payload.destination ?? 'today'
    const cleanTitle = payload.title.trim()
    if (!cleanTitle) return

    const xpValue = DIFFICULTY_XP[payload.difficulty]
    const focusXp = payload.focusXpPerSession ?? DEFAULT_FOCUS_SESSION_XP
    const focusMins = payload.defaultFocusMinutes ?? DEFAULT_FOCUS_MINUTES

    if (destination === 'today') {
      updateTodayRecord((day) => {
        day.tasks.push({
          id: generateId('task'),
          title: cleanTitle,
          slot: payload.slot ?? 'morning',
          category: payload.category,
          difficulty: payload.difficulty,
          xpValue,
          mode: payload.mode,
          focusXpPerSession: focusXp,
          defaultFocusMinutes: focusMins,
          isEssential: Boolean(payload.isEssential),
          completed: false,
          focusSessions: 0,
          focusMinutes: 0,
        })
      })
      showToast('Tarea agregada a Hoy', 'sky')
      return
    }

    const planned: PlannedTask = {
      id: generateId('plan'),
      title: cleanTitle,
      slot: destination === 'tomorrow' ? payload.slot ?? 'morning' : payload.slot,
      category: payload.category,
      difficulty: payload.difficulty,
      xpValue,
      mode: payload.mode,
      focusXpPerSession: focusXp,
      defaultFocusMinutes: focusMins,
      createdAt: new Date().toISOString(),
    }

    if (destination === 'tomorrow') {
      state.value.tomorrowTasks.push(planned)
      showToast('Tarea planeada para Mañana', 'sky')
    } else {
      state.value.laterTasks.push(planned)
      showToast('Guardada en Para después', 'sky')
    }
  }

  function addQuickTask(payload: OneOffTaskPayload) {
    addOneOffTask(payload)
  }

  function updatePlannedTask(
    from: 'tomorrow' | 'later',
    id: string,
    payload: OneOffTaskPayload,
  ) {
    const list = from === 'tomorrow' ? state.value.tomorrowTasks : state.value.laterTasks
    const idx = list.findIndex((t) => t.id === id)
    if (idx === -1) return

    const targetDest = payload.destination ?? from
    const cleanTitle = payload.title.trim()
    if (!cleanTitle) return

    if (targetDest === from) {
      list[idx] = {
        ...list[idx],
        title: cleanTitle,
        slot: from === 'tomorrow' ? payload.slot ?? 'morning' : payload.slot,
        category: payload.category,
        difficulty: payload.difficulty,
        xpValue: DIFFICULTY_XP[payload.difficulty],
        mode: payload.mode,
        focusXpPerSession: payload.focusXpPerSession ?? DEFAULT_FOCUS_SESSION_XP,
        defaultFocusMinutes: payload.defaultFocusMinutes ?? DEFAULT_FOCUS_MINUTES,
      }
      showToast('Tarea actualizada', 'emerald')
      return
    }

    // Destination changed during edit
    list.splice(idx, 1)
    addOneOffTask({ ...payload, destination: targetDest })
  }

  function deletePlannedTask(source: 'tomorrow' | 'later', id: string) {
    if (source === 'tomorrow') {
      state.value.tomorrowTasks = state.value.tomorrowTasks.filter((t) => t.id !== id)
    } else {
      state.value.laterTasks = state.value.laterTasks.filter((t) => t.id !== id)
    }
    showToast('Tarea eliminada', 'amber')
  }

  function moveTodayTaskToTomorrow(taskId: string): { ok: boolean } {
    ensureTodayReady(todayKey.value)
    const day = state.value.days[todayKey.value]
    const task = day.tasks.find((t) => t.id === taskId)
    if (!task || task.habitId) return { ok: false }

    if (isTaskSatisfied(task)) {
      showToast('Desmarca la tarea primero para poder moverla', 'amber')
      return { ok: false }
    }

    updateTodayRecord((d) => {
      d.tasks = d.tasks.filter((t) => t.id !== taskId)
    })
    state.value.tomorrowTasks.push(
      createPlannedTaskFromDaily(task, { keepSlot: true, carriedOverFrom: todayKey.value }),
    )
    showToast('Pospuesta a Mañana', 'sky')
    return { ok: true }
  }

  function moveTodayTaskToLater(taskId: string): { ok: boolean } {
    ensureTodayReady(todayKey.value)
    const day = state.value.days[todayKey.value]
    const task = day.tasks.find((t) => t.id === taskId)
    if (!task || task.habitId) return { ok: false }

    if (isTaskSatisfied(task)) {
      showToast('Desmarca la tarea primero para poder moverla', 'amber')
      return { ok: false }
    }

    updateTodayRecord((d) => {
      d.tasks = d.tasks.filter((t) => t.id !== taskId)
    })
    state.value.laterTasks.push(
      createPlannedTaskFromDaily(task, { keepSlot: false }),
    )
    showToast('Enviada a Para después', 'sky')
    return { ok: true }
  }

  function moveTomorrowTaskToToday(taskId: string): { ok: boolean } {
    const idx = state.value.tomorrowTasks.findIndex((t) => t.id === taskId)
    if (idx === -1) return { ok: false }
    const [planned] = state.value.tomorrowTasks.splice(idx, 1)
    updateTodayRecord((d) => {
      d.tasks.push(createDailyTaskFromPlanned(planned, 'morning'))
    })
    showToast('Adelantada a Hoy', 'emerald')
    return { ok: true }
  }

  function moveTomorrowTaskToLater(taskId: string): { ok: boolean } {
    const idx = state.value.tomorrowTasks.findIndex((t) => t.id === taskId)
    if (idx === -1) return { ok: false }
    const [planned] = state.value.tomorrowTasks.splice(idx, 1)
    state.value.laterTasks.push({ ...planned, slot: undefined })
    showToast('Enviada a Para después', 'sky')
    return { ok: true }
  }

  function moveLaterTaskToToday(
    taskId: string,
    slot?: TimeSlot,
  ): { ok: boolean; needsSlot?: boolean } {
    const idx = state.value.laterTasks.findIndex((t) => t.id === taskId)
    if (idx === -1) return { ok: false }
    const targetSlot = slot ?? state.value.laterTasks[idx].slot
    if (!targetSlot) return { ok: false, needsSlot: true }

    const [planned] = state.value.laterTasks.splice(idx, 1)
    updateTodayRecord((d) => {
      d.tasks.push(createDailyTaskFromPlanned({ ...planned, slot: targetSlot }, targetSlot))
    })
    showToast('Movida a Hoy', 'emerald')
    return { ok: true }
  }

  function moveLaterTaskToTomorrow(
    taskId: string,
    slot?: TimeSlot,
  ): { ok: boolean; needsSlot?: boolean } {
    const idx = state.value.laterTasks.findIndex((t) => t.id === taskId)
    if (idx === -1) return { ok: false }
    const targetSlot = slot ?? state.value.laterTasks[idx].slot
    if (!targetSlot) return { ok: false, needsSlot: true }

    const [planned] = state.value.laterTasks.splice(idx, 1)
    state.value.tomorrowTasks.push({ ...planned, slot: targetSlot })
    showToast('Planeada para Mañana', 'sky')
    return { ok: true }
  }

  function deleteDailyTask(taskId: string) {
    updateTodayRecord((day) => {
      day.tasks = day.tasks.filter((t) => t.id !== taskId)
    })
  }

  function openFocusForTask(taskId: string) {
    activeFocusTaskId.value = taskId
  }

  function closeFocus() {
    activeFocusTaskId.value = null
  }

  function recordFocusSession(taskId: string, minutes: number, sessionsEarned: number) {
    let earnedXp = 0
    updateTodayRecord((day) => {
      const task = day.tasks.find((t) => t.id === taskId)
      if (!task) return
      task.focusMinutes += Math.max(1, Math.round(minutes))
      if (sessionsEarned > 0) {
        task.focusSessions += sessionsEarned
        earnedXp = sessionsEarned * task.focusXpPerSession
      }
    })
    if (earnedXp > 0) {
      showToast(`Sesión Focus completada: +${earnedXp} XP`, 'emerald')
    } else {
      showToast(`Tiempo Focus registrado (${Math.max(1, Math.round(minutes))} min)`, 'sky')
    }
  }

  function toggleRestDay() {
    updateTodayRecord((day) => {
      day.isRestDay = !day.isRestDay
    })
    if (todayRecord.value.isRestDay) {
      showToast('Modo Descanso activado · Tu racha está protegida', 'sky')
    } else {
      showToast('Modo Descanso desactivado', 'amber')
    }
  }

  function closeToday(payload: {
    toTomorrow: string[]
    toLater: string[]
    toDiscard: string[]
  }) {
    ensureTodayReady(todayKey.value)
    const day = state.value.days[todayKey.value]

    const toTomorrowSet = new Set(payload.toTomorrow)
    const toLaterSet = new Set(payload.toLater)
    const toDiscardSet = new Set(payload.toDiscard)

    const movedToTomorrow: PlannedTask[] = []
    const movedToLater: PlannedTask[] = []

    const remainingTasks: DailyTask[] = []
    for (const t of day.tasks) {
      if (!t.habitId && !isTaskSatisfied(t)) {
        if (toTomorrowSet.has(t.id)) {
          movedToTomorrow.push(
            createPlannedTaskFromDaily(t, { keepSlot: true, carriedOverFrom: todayKey.value }),
          )
          continue
        }
        if (toLaterSet.has(t.id)) {
          movedToLater.push(createPlannedTaskFromDaily(t, { keepSlot: false }))
          continue
        }
        if (toDiscardSet.has(t.id)) {
          continue
        }
      }
      remainingTasks.push(t)
    }

    day.tasks = remainingTasks
    day.closed = true
    state.value.days[todayKey.value] = recalculateDayMetrics(day)

    if (movedToTomorrow.length > 0) {
      state.value.tomorrowTasks.push(...movedToTomorrow)
    }
    if (movedToLater.length > 0) {
      state.value.laterTasks.push(...movedToLater)
    }

    const totalMoved = movedToTomorrow.length + movedToLater.length
    showToast(
      totalMoved > 0
        ? `Día cerrado · ${movedToTomorrow.length} a Mañana, ${movedToLater.length} a Para después`
        : 'Día cerrado y guardado en tu mapa de calor',
      'emerald',
    )
  }

  function resolvePendingRollover(payload: {
    toToday: string[]
    toLater: string[]
  }) {
    if (!pendingRollover.value) return
    const toTodaySet = new Set(payload.toToday)
    const toLaterSet = new Set(payload.toLater)

    const selectedToday = pendingRollover.value.tasks.filter((t) =>
      toTodaySet.has(t.id),
    )
    const selectedLater = pendingRollover.value.tasks.filter((t) =>
      toLaterSet.has(t.id),
    )

    if (selectedToday.length > 0) {
      updateTodayRecord((day) => {
        for (const t of selectedToday) {
          day.tasks.push({
            ...t,
            id: generateId('task'),
            completed: false,
            completedAt: undefined,
            focusSessions: 0,
            focusMinutes: 0,
            carriedOverFrom: pendingRollover.value?.sourceDate,
          })
        }
      })
    }

    if (selectedLater.length > 0) {
      for (const t of selectedLater) {
        state.value.laterTasks.push(
          createPlannedTaskFromDaily(t, { keepSlot: false }),
        )
      }
    }

    if (selectedToday.length > 0 || selectedLater.length > 0) {
      showToast(
        `${selectedToday.length} a Hoy · ${selectedLater.length} a Para después`,
        'sky',
      )
    }
    pendingRollover.value = null
  }

  // Habits CRUD
  function addHabit(payload: Omit<HabitTemplate, 'id'>): { ok: boolean; error?: string } {
    if (
      payload.active &&
      payload.isEssential &&
      activeEssentialHabitsCount.value >= MAX_ESSENTIAL_HABITS
    ) {
      return {
        ok: false,
        error: `Puedes tener máximo ${MAX_ESSENTIAL_HABITS} hábitos Esenciales activos.`,
      }
    }
    const habit: HabitTemplate = { ...payload, id: generateId('hab') }
    state.value.habits.push(habit)

    // Add to today if applicable
    const todayWeekday = getDayOfWeek(todayKey.value)
    if (habit.active && habit.daysOfWeek.includes(todayWeekday) && state.value.days[todayKey.value]) {
      updateTodayRecord((day) => {
        day.tasks.push(createDailyTaskFromHabit(habit))
      })
    }
    showToast('Hábito base guardado', 'emerald')
    return { ok: true }
  }

  function updateHabit(
    id: string,
    patch: Partial<Omit<HabitTemplate, 'id'>>,
  ): { ok: boolean; error?: string } {
    const idx = state.value.habits.findIndex((h) => h.id === id)
    if (idx === -1) return { ok: false, error: 'Hábito no encontrado.' }
    const current = state.value.habits[idx]
    const next: HabitTemplate = { ...current, ...patch }

    const otherEssentials = state.value.habits.filter(
      (h) => h.id !== id && h.active && h.isEssential,
    ).length
    if (next.active && next.isEssential && otherEssentials >= MAX_ESSENTIAL_HABITS) {
      return {
        ok: false,
        error: `Puedes tener máximo ${MAX_ESSENTIAL_HABITS} hábitos Esenciales activos.`,
      }
    }

    state.value.habits[idx] = next

    // Sync today's tasks with updated habit schedule and fields
    if (state.value.days[todayKey.value]) {
      const todayWeekday = getDayOfWeek(todayKey.value)
      const appliesToday = next.active && next.daysOfWeek.includes(todayWeekday)

      updateTodayRecord((day) => {
        const existingIdx = day.tasks.findIndex((t) => t.habitId === id)
        if (!appliesToday) {
          if (existingIdx !== -1 && !isTaskSatisfied(day.tasks[existingIdx])) {
            day.tasks.splice(existingIdx, 1)
          }
          return
        }

        if (existingIdx !== -1) {
          const existing = day.tasks[existingIdx]
          existing.title = next.title
          existing.slot = next.slot
          existing.category = next.category
          existing.difficulty = next.difficulty
          existing.xpValue = DIFFICULTY_XP[next.difficulty]
          existing.mode = next.mode
          existing.focusXpPerSession = next.focusXpPerSession
          existing.defaultFocusMinutes = next.defaultFocusMinutes
          existing.isEssential = next.isEssential
        } else {
          day.tasks.push(createDailyTaskFromHabit(next))
        }
      })
    }
    showToast('Hábito actualizado', 'emerald')
    return { ok: true }
  }

  function deleteHabit(id: string) {
    state.value.habits = state.value.habits.filter((h) => h.id !== id)
    if (state.value.days[todayKey.value]) {
      updateTodayRecord((day) => {
        day.tasks = day.tasks.filter(
          (t) => !(t.habitId === id && !isTaskSatisfied(t)),
        )
      })
    }
    showToast('Hábito eliminado', 'amber')
  }

  // Rewards CRUD & Redemption
  function addReward(payload: Omit<Reward, 'id'>) {
    state.value.rewards.push({
      id: generateId('rew'),
      title: payload.title.trim(),
      description: payload.description.trim(),
      costXp: Math.max(5, Math.round(payload.costXp)),
    })
    showToast('Recompensa creada', 'emerald')
  }

  function updateReward(id: string, patch: Partial<Omit<Reward, 'id'>>) {
    const idx = state.value.rewards.findIndex((r) => r.id === id)
    if (idx === -1) return
    state.value.rewards[idx] = {
      ...state.value.rewards[idx],
      ...patch,
      costXp:
        patch.costXp !== undefined
          ? Math.max(5, Math.round(patch.costXp))
          : state.value.rewards[idx].costXp,
    }
    showToast('Recompensa actualizada', 'emerald')
  }

  function deleteReward(id: string) {
    state.value.rewards = state.value.rewards.filter((r) => r.id !== id)
    showToast('Recompensa eliminada', 'amber')
  }

  function redeemReward(id: string): { ok: boolean; error?: string } {
    const reward = state.value.rewards.find((r) => r.id === id)
    if (!reward) return { ok: false, error: 'Recompensa no encontrada.' }
    if (xpSummary.value.availableXp < reward.costXp) {
      return { ok: false, error: 'No tienes suficientes XP disponibles.' }
    }
    state.value.redemptions.unshift({
      id: generateId('red'),
      rewardId: reward.id,
      rewardTitle: reward.title,
      costXp: reward.costXp,
      redeemedAt: new Date().toISOString(),
    })
    playBonusPing()
    showToast(`¡Canjeado: ${reward.title}! (-${reward.costXp} XP)`, 'emerald')
    return { ok: true }
  }

  // Season & Backup
  function updateSeason(patch: Partial<Omit<SeasonConfig, 'onboardingCompleted'>>) {
    state.value.season = {
      ...state.value.season,
      ...patch,
    }
    showToast('Periodo actualizado', 'emerald')
  }

  function exportBackup(): string {
    return exportBackupJson(state.value)
  }

  function importBackup(rawJson: string): { ok: boolean; error?: string } {
    const result = parseAndValidateBackup(rawJson)
    if (!result.ok) {
      return { ok: false, error: result.error }
    }
    state.value = result.state
    ensureTodayReady(getTodayKey())
    showToast('Respaldo restaurado correctamente', 'emerald')
    return { ok: true }
  }

  return {
    state,
    todayKey,
    activeTab,
    activeFocusTaskId,
    activeFocusTask,
    pendingRollover,
    toast,
    todayRecord,
    tomorrowKey,
    tomorrowBaseHabits,
    tomorrowTasksCount,
    laterTasksCount,
    completedCategoriesToday,
    streakStats,
    xpSummary,
    seasonStats,
    activeEssentialHabitsCount,
    showToast,
    ensureTodayReady,
    completeOnboarding,
    toggleTask,
    addOneOffTask,
    addQuickTask,
    updatePlannedTask,
    deletePlannedTask,
    moveTodayTaskToTomorrow,
    moveTodayTaskToLater,
    moveTomorrowTaskToToday,
    moveTomorrowTaskToLater,
    moveLaterTaskToToday,
    moveLaterTaskToTomorrow,
    deleteDailyTask,
    openFocusForTask,
    closeFocus,
    recordFocusSession,
    toggleRestDay,
    closeToday,
    resolvePendingRollover,
    addHabit,
    updateHabit,
    deleteHabit,
    addReward,
    updateReward,
    deleteReward,
    redeemReward,
    updateSeason,
    exportBackup,
    importBackup,
  }
})
