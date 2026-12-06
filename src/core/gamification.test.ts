import { describe, expect, it } from 'vitest'
import {
  BALANCE_BONUS_XP,
  DIFFICULTY_XP,
  type DailyTask,
  type DayRecord,
  type HabitTemplate,
} from '../types/models'
import {
  buildDayFromHabits,
  calculateSeasonStats,
  calculateStreaks,
  calculateXpSummary,
  recalculateDayMetrics,
} from './gamification'
import { createDefaultState, exportBackupJson, parseAndValidateBackup } from './storage'

function makeTask(overrides: Partial<DailyTask> = {}): DailyTask {
  return {
    id: 't1',
    title: 'Test Task',
    slot: 'morning',
    category: 'physical',
    difficulty: 'medium',
    xpValue: DIFFICULTY_XP.medium,
    mode: 'check',
    focusXpPerSession: 25,
    defaultFocusMinutes: 25,
    isEssential: false,
    completed: false,
    focusSessions: 0,
    focusMinutes: 0,
    ...overrides,
  }
}

describe('Gamification Engine', () => {
  it('calculates XP for easy/medium/hard tasks and reverses cleanly when unchecked', () => {
    const day: DayRecord = {
      date: '2026-12-06',
      tasks: [
        makeTask({ id: '1', difficulty: 'easy', xpValue: 10, completed: true, category: 'physical' }),
        makeTask({ id: '2', difficulty: 'medium', xpValue: 25, completed: true, category: 'project' }),
        makeTask({ id: '3', difficulty: 'hard', xpValue: 50, completed: false, category: 'personal' }),
      ],
      isRestDay: false,
      closed: false,
      balanceBonusAwarded: false,
      essentialShieldEarned: false,
      completionRate: 0,
      xpEarned: 0,
      focusMinutes: 0,
    }

    const first = recalculateDayMetrics(day)
    expect(first.xpEarned).toBe(35)
    expect(first.completionRate).toBe(67)
    expect(first.balanceBonusAwarded).toBe(false)

    // Complete third category -> triggers Balance Bonus (+20 XP)
    day.tasks[2].completed = true
    const second = recalculateDayMetrics(day)
    expect(second.balanceBonusAwarded).toBe(true)
    expect(second.xpEarned).toBe(10 + 25 + 50 + BALANCE_BONUS_XP)
    expect(second.completionRate).toBe(100)

    // Uncheck third task -> reverses task XP and Balance Bonus
    day.tasks[2].completed = false
    const third = recalculateDayMetrics(day)
    expect(third.balanceBonusAwarded).toBe(false)
    expect(third.xpEarned).toBe(35)
  })

  it('awards Focus XP per completed session without needing full task completion', () => {
    const day: DayRecord = {
      date: '2026-12-06',
      tasks: [
        makeTask({
          id: 'f1',
          mode: 'focus',
          category: 'project',
          focusXpPerSession: 25,
          focusSessions: 2,
          focusMinutes: 50,
          isEssential: true,
          completed: false,
        }),
      ],
      isRestDay: false,
      closed: false,
      balanceBonusAwarded: false,
      essentialShieldEarned: false,
      completionRate: 0,
      xpEarned: 0,
      focusMinutes: 0,
    }

    const res = recalculateDayMetrics(day)
    expect(res.xpEarned).toBe(50)
    expect(res.focusMinutes).toBe(50)
    expect(res.essentialShieldEarned).toBe(true)
    expect(res.completionRate).toBe(100)
  })

  it('secures streak shield only when all essential tasks are satisfied', () => {
    const day: DayRecord = {
      date: '2026-12-06',
      tasks: [
        makeTask({ id: 'e1', isEssential: true, completed: true }),
        makeTask({ id: 'e2', isEssential: true, completed: false }),
        makeTask({ id: 'o1', isEssential: false, completed: true }),
      ],
      isRestDay: false,
      closed: false,
      balanceBonusAwarded: false,
      essentialShieldEarned: false,
      completionRate: 0,
      xpEarned: 0,
      focusMinutes: 0,
    }

    expect(recalculateDayMetrics(day).essentialShieldEarned).toBe(false)
    day.tasks[1].completed = true
    expect(recalculateDayMetrics(day).essentialShieldEarned).toBe(true)
  })

  it('calculates current and max streaks while freezing streak on Rest Days', () => {
    const makeRec = (
      date: string,
      opts: { shield?: boolean; rest?: boolean },
    ): DayRecord => ({
      date,
      tasks: [],
      isRestDay: Boolean(opts.rest),
      closed: true,
      balanceBonusAwarded: false,
      essentialShieldEarned: Boolean(opts.shield),
      completionRate: opts.shield ? 100 : 0,
      xpEarned: opts.shield ? 25 : 0,
      focusMinutes: 0,
    })

    const days: Record<string, DayRecord> = {
      '2026-12-01': makeRec('2026-12-01', { shield: true }),
      '2026-12-02': makeRec('2026-12-02', { rest: true }), // frozen!
      '2026-12-03': makeRec('2026-12-03', { shield: true }),
      '2026-12-04': makeRec('2026-12-04', { shield: false }), // broken
      '2026-12-05': makeRec('2026-12-05', { shield: true }),
      '2026-12-06': makeRec('2026-12-06', { rest: true }), // today rest -> keeps streak 1
    }

    const stats = calculateStreaks(days, '2026-12-06')
    expect(stats.maxStreak).toBe(2)
    expect(stats.currentStreak).toBe(1)
    expect(stats.todayIsRest).toBe(true)
  })

  it('builds daily tasks matching weekday and includes carried over tasks', () => {
    // 2026-12-06 is Sunday (day 0)
    const habits: HabitTemplate[] = [
      {
        id: 'h1',
        title: 'Sunday Run',
        slot: 'morning',
        category: 'physical',
        difficulty: 'medium',
        mode: 'check',
        focusXpPerSession: 25,
        defaultFocusMinutes: 25,
        isEssential: true,
        daysOfWeek: [0],
        active: true,
      },
      {
        id: 'h2',
        title: 'Monday Only',
        slot: 'afternoon',
        category: 'project',
        difficulty: 'hard',
        mode: 'focus',
        focusXpPerSession: 25,
        defaultFocusMinutes: 25,
        isEssential: false,
        daysOfWeek: [1],
        active: true,
      },
    ]

    const carried = [makeTask({ id: 'old', title: 'Carried Over Task' })]
    const day = buildDayFromHabits('2026-12-06', habits, carried)
    expect(day.tasks).toHaveLength(2)
    expect(day.tasks.map((t) => t.title)).toEqual(['Sunday Run', 'Carried Over Task'])
  })

  it('computes XP wallet balance and season statistics accurately', () => {
    const day1 = recalculateDayMetrics({
      date: '2026-12-05',
      tasks: [
        makeTask({ id: '1', category: 'physical', xpValue: 50, completed: true }),
        makeTask({ id: '2', category: 'project', mode: 'focus', focusSessions: 2, focusMinutes: 50 }),
      ],
      isRestDay: false,
      closed: true,
      balanceBonusAwarded: false,
      essentialShieldEarned: false,
      completionRate: 0,
      xpEarned: 0,
      focusMinutes: 0,
    })

    const days = { '2026-12-05': day1 }
    const redemptions = [
      {
        id: 'r1',
        rewardId: 'rew1',
        rewardTitle: 'Pizza',
        costXp: 60,
        redeemedAt: '2026-12-05T20:00:00Z',
      },
    ]

    const wallet = calculateXpSummary(days, redemptions)
    expect(wallet.totalEarned).toBe(100)
    expect(wallet.totalSpent).toBe(60)
    expect(wallet.availableXp).toBe(40)

    const season = calculateSeasonStats(days, '2026-12-01', '2026-12-10')
    expect(season.totalXpEarned).toBe(100)
    expect(season.totalFocusMinutes).toBe(50)
    expect(season.categoryCompletedCounts.physical).toBe(1)
    expect(season.categoryCompletedCounts.project).toBe(1)
    expect(season.categoryCompletedCounts.personal).toBe(0)
  })
})

describe('Local Backup Serialization', () => {
  it('exports and restores valid JSON backup cleanly', () => {
    const state = createDefaultState()
    state.season.name = 'Vacaciones Verano'
    state.season.onboardingCompleted = true
    const raw = exportBackupJson(state)
    const parsed = parseAndValidateBackup(raw)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.state.season.name).toBe('Vacaciones Verano')
      expect(parsed.state.season.onboardingCompleted).toBe(true)
    }
  })

  it('rejects corrupted or malformed JSON backups', () => {
    expect(parseAndValidateBackup('not-json').ok).toBe(false)
    expect(parseAndValidateBackup('{"foo":"bar"}').ok).toBe(false)
  })

  it('migrates legacy queuedCarryOver field into tomorrowTasks cleanly', () => {
    const legacy = {
      schemaVersion: 1,
      season: {
        name: 'Vacaciones Legacy',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        onboardingCompleted: true,
      },
      habits: [],
      days: {},
      queuedCarryOver: [
        makeTask({ id: 'legacy-1', title: 'Tarea heredada', slot: 'evening' }),
      ],
      rewards: [],
      redemptions: [],
      lastActiveDate: '2026-12-05',
    }

    const parsed = parseAndValidateBackup(JSON.stringify(legacy))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) {
      expect(parsed.state.tomorrowTasks).toHaveLength(1)
      expect(parsed.state.tomorrowTasks[0].title).toBe('Tarea heredada')
      expect(parsed.state.tomorrowTasks[0].slot).toBe('evening')
      expect(parsed.state.laterTasks).toEqual([])
    }
  })
})
