import {
  BALANCE_BONUS_XP,
  DIFFICULTY_XP,
  type Category,
  type DailyTask,
  type DayRecord,
  type HabitTemplate,
  type PlannedTask,
  type Redemption,
  type TimeSlot,
} from '../types/models'
import { addDays, compareDateKeys, generateId, getDayOfWeek } from '../utils/dates'

export function isTaskSatisfied(task: DailyTask): boolean {
  return task.completed || (task.mode === 'focus' && task.focusSessions > 0)
}

export function calculateTaskXp(task: DailyTask): number {
  const focusXp = task.focusSessions * task.focusXpPerSession
  if (task.mode === 'focus') {
    const manualCompletionXp = task.completed && task.focusSessions === 0 ? task.xpValue : 0
    return focusXp + manualCompletionXp
  }
  return (task.completed ? task.xpValue : 0) + focusXp
}

export function getCompletedCategories(tasks: DailyTask[]): Set<Category> {
  const set = new Set<Category>()
  for (const task of tasks) {
    if (isTaskSatisfied(task)) {
      set.add(task.category)
    }
  }
  return set
}

export function recalculateDayMetrics(day: DayRecord): DayRecord {
  const tasks = day.tasks
  const satisfiedTasks = tasks.filter(isTaskSatisfied)
  const completedCategories = getCompletedCategories(tasks)

  const balanceBonusAwarded =
    completedCategories.has('physical') &&
    completedCategories.has('project') &&
    completedCategories.has('personal')

  const essentialTasks = tasks.filter((t) => t.isEssential)
  const essentialShieldEarned =
    !day.isRestDay &&
    (essentialTasks.length > 0
      ? essentialTasks.every(isTaskSatisfied)
      : tasks.length > 0 && satisfiedTasks.length > 0)

  const completionRate =
    tasks.length === 0 ? 0 : Math.round((satisfiedTasks.length / tasks.length) * 100)

  const tasksXp = tasks.reduce((sum, task) => sum + calculateTaskXp(task), 0)
  const xpEarned = tasksXp + (balanceBonusAwarded ? BALANCE_BONUS_XP : 0)
  const focusMinutes = tasks.reduce((sum, task) => sum + task.focusMinutes, 0)

  return {
    ...day,
    balanceBonusAwarded,
    essentialShieldEarned,
    completionRate,
    xpEarned,
    focusMinutes,
  }
}

export function createDailyTaskFromHabit(habit: HabitTemplate): DailyTask {
  return {
    id: generateId('task'),
    habitId: habit.id,
    title: habit.title,
    slot: habit.slot,
    category: habit.category,
    difficulty: habit.difficulty,
    xpValue: DIFFICULTY_XP[habit.difficulty],
    mode: habit.mode,
    focusXpPerSession: habit.focusXpPerSession,
    defaultFocusMinutes: habit.defaultFocusMinutes,
    isEssential: habit.isEssential,
    completed: false,
    focusSessions: 0,
    focusMinutes: 0,
  }
}

export function createDailyTaskFromPlanned(
  planned: PlannedTask,
  fallbackSlot: TimeSlot = 'morning',
): DailyTask {
  return {
    id: generateId('task'),
    title: planned.title,
    slot: planned.slot ?? fallbackSlot,
    category: planned.category,
    difficulty: planned.difficulty,
    xpValue: planned.xpValue,
    mode: planned.mode,
    focusXpPerSession: planned.focusXpPerSession,
    defaultFocusMinutes: planned.defaultFocusMinutes,
    isEssential: false,
    completed: false,
    focusSessions: 0,
    focusMinutes: 0,
    carriedOverFrom: planned.carriedOverFrom,
  }
}

export function createPlannedTaskFromDaily(
  task: DailyTask,
  opts: { keepSlot?: boolean; carriedOverFrom?: string } = {},
): PlannedTask {
  return {
    id: generateId('plan'),
    title: task.title,
    slot: opts.keepSlot === false ? undefined : task.slot,
    category: task.category,
    difficulty: task.difficulty,
    xpValue: task.xpValue,
    mode: task.mode,
    focusXpPerSession: task.focusXpPerSession,
    defaultFocusMinutes: task.defaultFocusMinutes,
    createdAt: new Date().toISOString(),
    carriedOverFrom: opts.carriedOverFrom ?? task.carriedOverFrom,
  }
}

export function buildDayFromHabits(
  dateKey: string,
  habits: HabitTemplate[],
  tomorrowTasks: (DailyTask | PlannedTask)[] = [],
): DayRecord {
  const weekday = getDayOfWeek(dateKey)
  const habitTasks = habits
    .filter((h) => h.active && h.daysOfWeek.includes(weekday))
    .map(createDailyTaskFromHabit)

  const promotedTasks = tomorrowTasks.map((task) => ({
    id: generateId('task'),
    title: task.title,
    slot: task.slot ?? 'morning',
    category: task.category,
    difficulty: task.difficulty,
    xpValue: task.xpValue,
    mode: task.mode,
    focusXpPerSession: task.focusXpPerSession,
    defaultFocusMinutes: task.defaultFocusMinutes,
    isEssential: 'isEssential' in task ? task.isEssential : false,
    completed: false,
    completedAt: undefined,
    focusSessions: 0,
    focusMinutes: 0,
    carriedOverFrom: task.carriedOverFrom,
  }))

  return recalculateDayMetrics({
    date: dateKey,
    tasks: [...habitTasks, ...promotedTasks],
    isRestDay: false,
    closed: false,
    balanceBonusAwarded: false,
    essentialShieldEarned: false,
    completionRate: 0,
    xpEarned: 0,
    focusMinutes: 0,
  })
}

export interface StreakStats {
  currentStreak: number
  maxStreak: number
  todaySecured: boolean
  todayIsRest: boolean
}

export function calculateStreaks(
  days: Record<string, DayRecord>,
  todayKey: string,
): StreakStats {
  const today = days[todayKey]
  const todaySecured = Boolean(today?.essentialShieldEarned)
  const todayIsRest = Boolean(today?.isRestDay)

  const pastOrTodayKeys = Object.keys(days)
    .filter((k) => compareDateKeys(k, todayKey) <= 0)
    .sort(compareDateKeys)

  if (pastOrTodayKeys.length === 0) {
    return { currentStreak: 0, maxStreak: 0, todaySecured, todayIsRest }
  }

  // Max streak across continuous calendar timeline from earliest recorded day to today
  let maxStreak = 0
  let running = 0
  let cursor = pastOrTodayKeys[0]

  while (compareDateKeys(cursor, todayKey) <= 0) {
    const rec = days[cursor]
    if (rec?.isRestDay) {
      // Rest day freezes streak without incrementing or resetting
    } else if (rec?.essentialShieldEarned) {
      running += 1
      if (running > maxStreak) maxStreak = running
    } else if (cursor !== todayKey) {
      running = 0
    }
    cursor = addDays(cursor, 1)
  }

  // Current streak walking backwards from today
  let currentStreak = 0
  if (todaySecured) {
    currentStreak += 1
  }

  let backCursor = addDays(todayKey, -1)
  const earliestKey = pastOrTodayKeys[0]
  while (compareDateKeys(backCursor, earliestKey) >= 0) {
    const rec = days[backCursor]
    if (rec?.isRestDay) {
      backCursor = addDays(backCursor, -1)
      continue
    }
    if (rec?.essentialShieldEarned) {
      currentStreak += 1
      backCursor = addDays(backCursor, -1)
      continue
    }
    break
  }

  return {
    currentStreak,
    maxStreak: Math.max(maxStreak, currentStreak),
    todaySecured,
    todayIsRest,
  }
}

export interface XpSummary {
  totalEarned: number
  totalSpent: number
  availableXp: number
  rawBalance: number
}

export function calculateXpSummary(
  days: Record<string, DayRecord>,
  redemptions: Redemption[],
): XpSummary {
  const totalEarned = Object.values(days).reduce((sum, day) => sum + day.xpEarned, 0)
  const totalSpent = redemptions.reduce((sum, r) => sum + r.costXp, 0)
  const rawBalance = totalEarned - totalSpent
  return {
    totalEarned,
    totalSpent,
    availableXp: Math.max(0, rawBalance),
    rawBalance,
  }
}

export interface SeasonStats {
  totalXpEarned: number
  totalFocusMinutes: number
  categoryCompletedCounts: Record<Category, number>
  activeDaysCount: number
  restDaysCount: number
  averageCompletion: number
}

export function calculateSeasonStats(
  days: Record<string, DayRecord>,
  startDate: string,
  endDate: string,
): SeasonStats {
  let totalXpEarned = 0
  let totalFocusMinutes = 0
  let activeDaysCount = 0
  let restDaysCount = 0
  let completionSum = 0

  const categoryCompletedCounts: Record<Category, number> = {
    physical: 0,
    project: 0,
    personal: 0,
  }

  for (const day of Object.values(days)) {
    if (
      compareDateKeys(day.date, startDate) < 0 ||
      compareDateKeys(day.date, endDate) > 0
    ) {
      continue
    }

    totalXpEarned += day.xpEarned
    totalFocusMinutes += day.focusMinutes

    if (day.isRestDay) {
      restDaysCount += 1
    } else if (day.tasks.length > 0) {
      activeDaysCount += 1
      completionSum += day.completionRate
    }

    for (const task of day.tasks) {
      if (isTaskSatisfied(task)) {
        categoryCompletedCounts[task.category] += 1
      }
    }
  }

  return {
    totalXpEarned,
    totalFocusMinutes,
    categoryCompletedCounts,
    activeDaysCount,
    restDaysCount,
    averageCompletion:
      activeDaysCount === 0 ? 0 : Math.round(completionSum / activeDaysCount),
  }
}
