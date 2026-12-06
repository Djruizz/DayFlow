export type TimeSlot = 'morning' | 'afternoon' | 'evening'
export type Category = 'physical' | 'project' | 'personal'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type TaskMode = 'check' | 'focus'
export type TaskDestination = 'today' | 'tomorrow' | 'later'
export type AppTab = 'today' | 'rewards' | 'progress' | 'settings'

export const DIFFICULTY_XP: Record<Difficulty, number> = {
  easy: 10,
  medium: 25,
  hard: 50,
}

export const BALANCE_BONUS_XP = 20
export const MAX_ESSENTIAL_HABITS = 3
export const DEFAULT_FOCUS_SESSION_XP = 25
export const DEFAULT_FOCUS_MINUTES = 25
export const MIN_STOPWATCH_MINUTES_FOR_XP = 10
export const CURRENT_SCHEMA_VERSION = 1

export const TIME_SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening']
export const CATEGORIES: Category[] = ['physical', 'project', 'personal']

export const SLOT_META: Record<
  TimeSlot,
  { label: string; subtitle: string; badgeClass: string }
> = {
  morning: {
    label: 'Mañana',
    subtitle: 'Arranque con energía',
    badgeClass: 'text-amber-300 bg-amber-500/10 border-amber-500/20',
  },
  afternoon: {
    label: 'Tarde',
    subtitle: 'Bloque principal',
    badgeClass: 'text-sky-300 bg-sky-500/10 border-sky-500/20',
  },
  evening: {
    label: 'Noche',
    subtitle: 'Cierre y calma',
    badgeClass: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/20',
  },
}

export const CATEGORY_META: Record<
  Category,
  {
    label: string
    shortLabel: string
    badgeClass: string
    dotClass: string
    barClass: string
    ringClass: string
  }
> = {
  physical: {
    label: 'Físico',
    shortLabel: 'Físico',
    badgeClass: 'text-orange-300 bg-orange-500/15 border-orange-500/25',
    dotClass: 'bg-orange-400',
    barClass: 'bg-orange-400',
    ringClass: 'ring-orange-400/50',
  },
  project: {
    label: 'Proyecto',
    shortLabel: 'Proyecto',
    badgeClass: 'text-sky-300 bg-sky-500/15 border-sky-500/25',
    dotClass: 'bg-sky-400',
    barClass: 'bg-sky-400',
    ringClass: 'ring-sky-400/50',
  },
  personal: {
    label: 'Personal',
    shortLabel: 'Personal',
    badgeClass: 'text-violet-300 bg-violet-500/15 border-violet-500/25',
    dotClass: 'bg-violet-400',
    barClass: 'bg-violet-400',
    ringClass: 'ring-violet-400/50',
  },
}

export const DIFFICULTY_META: Record<Difficulty, { label: string; xp: number }> = {
  easy: { label: 'Fácil', xp: 10 },
  medium: { label: 'Media', xp: 25 },
  hard: { label: 'Difícil', xp: 50 },
}

export const WEEKDAYS_SHORT = [
  { value: 1, label: 'L' },
  { value: 2, label: 'M' },
  { value: 3, label: 'X' },
  { value: 4, label: 'J' },
  { value: 5, label: 'V' },
  { value: 6, label: 'S' },
  { value: 0, label: 'D' },
]

export interface SeasonConfig {
  name: string
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  onboardingCompleted: boolean
}

export interface HabitTemplate {
  id: string
  title: string
  slot: TimeSlot
  category: Category
  difficulty: Difficulty
  mode: TaskMode
  focusXpPerSession: number
  defaultFocusMinutes: number
  isEssential: boolean
  daysOfWeek: number[] // 0 (Dom) - 6 (Sáb)
  active: boolean
}

export interface DailyTask {
  id: string
  habitId?: string
  title: string
  slot: TimeSlot
  category: Category
  difficulty: Difficulty
  xpValue: number
  mode: TaskMode
  focusXpPerSession: number
  defaultFocusMinutes: number
  isEssential: boolean
  completed: boolean
  completedAt?: string
  focusSessions: number
  focusMinutes: number
  carriedOverFrom?: string
}

export interface PlannedTask {
  id: string
  title: string
  slot?: TimeSlot
  category: Category
  difficulty: Difficulty
  xpValue: number
  mode: TaskMode
  focusXpPerSession: number
  defaultFocusMinutes: number
  createdAt: string
  carriedOverFrom?: string
}

export interface DayRecord {
  date: string // YYYY-MM-DD
  tasks: DailyTask[]
  isRestDay: boolean
  closed: boolean
  balanceBonusAwarded: boolean
  essentialShieldEarned: boolean
  completionRate: number // 0..100
  xpEarned: number
  focusMinutes: number
}

export interface Reward {
  id: string
  title: string
  description: string
  costXp: number
}

export interface Redemption {
  id: string
  rewardId: string
  rewardTitle: string
  costXp: number
  redeemedAt: string // ISO timestamp
}

export interface AppState {
  schemaVersion: number
  season: SeasonConfig
  habits: HabitTemplate[]
  days: Record<string, DayRecord>
  tomorrowTasks: PlannedTask[]
  laterTasks: PlannedTask[]
  rewards: Reward[]
  redemptions: Redemption[]
  lastActiveDate: string | null
}
