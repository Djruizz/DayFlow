import { CURRENT_SCHEMA_VERSION, type AppState, type DailyTask, type PlannedTask } from '../types/models'
import { addDays, getTodayKey } from '../utils/dates'
import { recalculateDayMetrics } from './gamification'

export const STORAGE_KEY = 'dayflow_app_v1'
export const LEGACY_STORAGE_KEY = 'ritmo_vacation_app_v1'

export function createDefaultState(): AppState {
  const today = getTodayKey()
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    season: {
      name: 'Mi Rutina Diaria',
      startDate: today,
      endDate: addDays(today, 29),
      onboardingCompleted: false,
    },
    habits: [],
    days: {},
    tomorrowTasks: [],
    laterTasks: [],
    rewards: [],
    redemptions: [],
    lastActiveDate: null,
  }
}

export function loadState(): AppState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultState()
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return createDefaultState()
    const parsed = parseAndValidateBackup(raw)
    if (!parsed.ok) return createDefaultState()
    return parsed.state
  } catch {
    return createDefaultState()
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota errors silently in private browsing
  }
}

export function exportBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      ...state,
      exportedAt: new Date().toISOString(),
    },
    null,
    2,
  )
}

export function parseAndValidateBackup(
  raw: string,
): { ok: true; state: AppState } | { ok: false; error: string } {
  try {
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') {
      return { ok: false, error: 'El archivo no contiene un objeto JSON válido.' }
    }

    if (
      !data.season ||
      typeof data.season.name !== 'string' ||
      typeof data.season.startDate !== 'string' ||
      typeof data.season.endDate !== 'string'
    ) {
      return { ok: false, error: 'Faltan los datos del periodo en el respaldo.' }
    }

    if (!Array.isArray(data.habits) || !Array.isArray(data.rewards) || !Array.isArray(data.redemptions)) {
      return { ok: false, error: 'Estructura de hábitos o recompensas inválida.' }
    }

    if (!data.days || typeof data.days !== 'object' || Array.isArray(data.days)) {
      return { ok: false, error: 'Estructura de registros diarios inválida.' }
    }

    const normalizedDays: AppState['days'] = {}
    for (const [dateKey, dayVal] of Object.entries(data.days)) {
      if (dayVal && typeof dayVal === 'object' && Array.isArray((dayVal as { tasks?: unknown }).tasks)) {
        normalizedDays[dateKey] = recalculateDayMetrics(dayVal as AppState['days'][string])
      }
    }

    const migratedTomorrow: PlannedTask[] = Array.isArray(data.tomorrowTasks)
      ? data.tomorrowTasks
      : Array.isArray(data.queuedCarryOver)
        ? (data.queuedCarryOver as DailyTask[]).map((t) => ({
            id: t.id,
            title: t.title,
            slot: t.slot,
            category: t.category,
            difficulty: t.difficulty,
            xpValue: t.xpValue,
            mode: t.mode,
            focusXpPerSession: t.focusXpPerSession,
            defaultFocusMinutes: t.defaultFocusMinutes,
            createdAt: new Date().toISOString(),
            carriedOverFrom: t.carriedOverFrom,
          }))
        : []

    const state: AppState = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      season: {
        name: data.season.name,
        startDate: data.season.startDate,
        endDate: data.season.endDate,
        onboardingCompleted: Boolean(data.season.onboardingCompleted),
      },
      habits: data.habits,
      days: normalizedDays,
      tomorrowTasks: migratedTomorrow,
      laterTasks: Array.isArray(data.laterTasks) ? data.laterTasks : [],
      rewards: data.rewards,
      redemptions: data.redemptions,
      lastActiveDate: typeof data.lastActiveDate === 'string' ? data.lastActiveDate : null,
    }

    return { ok: true, state }
  } catch {
    return { ok: false, error: 'No se pudo leer el archivo JSON. Verifica que no esté corrupto.' }
  }
}
