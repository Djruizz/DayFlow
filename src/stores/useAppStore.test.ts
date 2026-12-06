import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAppStore } from './useAppStore'
import { addDays, getDayOfWeek, getTodayKey } from '../utils/dates'

describe('One-off Task Management (Hoy / Mañana / Para después)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function setupOnboardedStore() {
    const store = useAppStore()
    const today = getTodayKey()
    store.completeOnboarding({
      season: {
        name: 'Vacaciones Test',
        startDate: today,
        endDate: addDays(today, 14),
      },
      habits: [
        {
          title: 'Hábito base diario',
          slot: 'morning',
          category: 'physical',
          difficulty: 'medium',
          mode: 'check',
          focusXpPerSession: 25,
          defaultFocusMinutes: 25,
          isEssential: true,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          active: true,
        },
      ],
      rewards: [],
    })
    return store
  }

  it('creates one-off tasks in Hoy, Mañana, and Para después without affecting today metrics for future items', () => {
    const store = setupOnboardedStore()
    expect(store.todayRecord.tasks).toHaveLength(1) // base habit

    store.addOneOffTask({
      title: 'Tarea Hoy',
      destination: 'today',
      slot: 'afternoon',
      category: 'project',
      difficulty: 'medium',
      mode: 'check',
    })
    store.addOneOffTask({
      title: 'Tarea Mañana',
      destination: 'tomorrow',
      slot: 'evening',
      category: 'personal',
      difficulty: 'easy',
      mode: 'check',
    })
    store.addOneOffTask({
      title: 'Idea Sin Fecha',
      destination: 'later',
      category: 'project',
      difficulty: 'hard',
      mode: 'focus',
    })

    expect(store.todayRecord.tasks).toHaveLength(2)
    expect(store.state.tomorrowTasks).toHaveLength(1)
    expect(store.state.tomorrowTasks[0].slot).toBe('evening')
    expect(store.state.laterTasks).toHaveLength(1)
    expect(store.state.laterTasks[0].slot).toBeUndefined()
    expect(store.xpSummary.availableXp).toBe(0)
  })

  it('enforces consistency rule: cannot move completed task from Hoy until unchecked', () => {
    const store = setupOnboardedStore()
    store.addOneOffTask({
      title: 'Revisar PR',
      destination: 'today',
      slot: 'afternoon',
      category: 'project',
      difficulty: 'medium',
      mode: 'check',
    })

    const task = store.todayRecord.tasks.find((t) => t.title === 'Revisar PR')!
    store.toggleTask(task.id)
    expect(store.xpSummary.availableXp).toBe(25)

    // Attempt to move while completed -> blocked
    const blocked = store.moveTodayTaskToTomorrow(task.id)
    expect(blocked.ok).toBe(false)
    expect(store.state.tomorrowTasks).toHaveLength(0)

    // Uncheck -> reverses XP and allows move
    store.toggleTask(task.id)
    expect(store.xpSummary.availableXp).toBe(0)

    const allowed = store.moveTodayTaskToTomorrow(task.id)
    expect(allowed.ok).toBe(true)
    expect(store.todayRecord.tasks.some((t) => t.id === task.id)).toBe(false)
    expect(store.state.tomorrowTasks).toHaveLength(1)
    expect(store.state.tomorrowTasks[0].slot).toBe('afternoon')
  })

  it('moves tasks cleanly across Mañana, Para después, and Hoy (requiring slot when missing)', () => {
    const store = setupOnboardedStore()
    store.addOneOffTask({
      title: 'Organizar fotos',
      destination: 'later',
      category: 'personal',
      difficulty: 'easy',
      mode: 'check',
    })

    const laterId = store.state.laterTasks[0].id
    // Without slot -> prompts for slot
    expect(store.moveLaterTaskToToday(laterId)).toEqual({ ok: false, needsSlot: true })

    // Provide slot -> moves to Hoy
    expect(store.moveLaterTaskToToday(laterId, 'evening')).toEqual({ ok: true })
    expect(store.state.laterTasks).toHaveLength(0)
    const todayTask = store.todayRecord.tasks.find((t) => t.title === 'Organizar fotos')!
    expect(todayTask.slot).toBe('evening')

    // Move Hoy -> Para después -> Mañana -> Hoy
    store.moveTodayTaskToLater(todayTask.id)
    expect(store.state.laterTasks).toHaveLength(1)
    const newLaterId = store.state.laterTasks[0].id
    expect(store.moveLaterTaskToTomorrow(newLaterId, 'morning')).toEqual({ ok: true })
    expect(store.state.tomorrowTasks).toHaveLength(1)

    const tomorrowId = store.state.tomorrowTasks[0].id
    expect(store.moveTomorrowTaskToToday(tomorrowId)).toEqual({ ok: true })
    expect(store.state.tomorrowTasks).toHaveLength(0)
    expect(store.todayRecord.tasks.some((t) => t.title === 'Organizar fotos')).toBe(true)
  })

  it('promotes tomorrowTasks automatically on calendar day change while keeping laterTasks intact', () => {
    const store = setupOnboardedStore()
    const today = store.todayKey
    const nextDay = addDays(today, 1)

    store.addOneOffTask({
      title: 'Planeada para mañana',
      destination: 'tomorrow',
      slot: 'afternoon',
      category: 'project',
      difficulty: 'hard',
      mode: 'check',
    })
    store.addOneOffTask({
      title: 'Para después persistente',
      destination: 'later',
      category: 'personal',
      difficulty: 'easy',
      mode: 'check',
    })

    // Simulate midnight / next day arrival
    store.ensureTodayReady(nextDay)

    expect(store.todayKey).toBe(nextDay)
    expect(store.state.tomorrowTasks).toHaveLength(0)
    expect(store.state.laterTasks).toHaveLength(1)
    expect(store.state.laterTasks[0].title).toBe('Para después persistente')

    const promoted = store.todayRecord.tasks.find(
      (t) => t.title === 'Planeada para mañana',
    )
    expect(promoted).toBeDefined()
    expect(promoted?.slot).toBe('afternoon')
    expect(promoted?.xpValue).toBe(50)
  })

  it('handles manual Close Day with Mañana, Para después, and Descartar without overwriting existing Mañana tasks', () => {
    const store = setupOnboardedStore()

    // Already planned task in Mañana
    store.addOneOffTask({
      title: 'Ya planeada en mañana',
      destination: 'tomorrow',
      slot: 'morning',
      category: 'physical',
      difficulty: 'easy',
      mode: 'check',
    })

    // 3 incomplete one-off tasks in Hoy
    store.addOneOffTask({
      title: 'Pasar a mañana',
      destination: 'today',
      slot: 'afternoon',
      category: 'project',
      difficulty: 'medium',
      mode: 'check',
    })
    store.addOneOffTask({
      title: 'Pasar a later',
      destination: 'today',
      slot: 'evening',
      category: 'personal',
      difficulty: 'easy',
      mode: 'check',
    })
    store.addOneOffTask({
      title: 'Descartar hoy',
      destination: 'today',
      slot: 'morning',
      category: 'personal',
      difficulty: 'easy',
      mode: 'check',
    })

    const t1 = store.todayRecord.tasks.find((t) => t.title === 'Pasar a mañana')!
    const t2 = store.todayRecord.tasks.find((t) => t.title === 'Pasar a later')!
    const t3 = store.todayRecord.tasks.find((t) => t.title === 'Descartar hoy')!

    store.closeToday({
      toTomorrow: [t1.id],
      toLater: [t2.id],
      toDiscard: [t3.id],
    })

    expect(store.todayRecord.closed).toBe(true)
    expect(store.state.tomorrowTasks.map((t) => t.title)).toEqual([
      'Ya planeada en mañana',
      'Pasar a mañana',
    ])
    expect(store.state.laterTasks.map((t) => t.title)).toEqual(['Pasar a later'])
    expect(store.todayRecord.tasks.some((t) => !t.habitId)).toBe(false)
  })

  it('syncs today task list immediately when editing habit daysOfWeek', () => {
    const store = setupOnboardedStore()
    const todayWeekday = getDayOfWeek(store.todayKey)
    const habit = store.state.habits[0]

    expect(store.todayRecord.tasks.some((t) => t.habitId === habit.id)).toBe(true)

    // Remove today's weekday from habit schedule -> disappears from today's list
    const withoutToday = habit.daysOfWeek.filter((d) => d !== todayWeekday)
    const res1 = store.updateHabit(habit.id, { daysOfWeek: withoutToday })
    expect(res1.ok).toBe(true)
    expect(store.todayRecord.tasks.some((t) => t.habitId === habit.id)).toBe(false)

    // Add today's weekday back -> reappears in today's list
    const res2 = store.updateHabit(habit.id, {
      daysOfWeek: [...withoutToday, todayWeekday],
    })
    expect(res2.ok).toBe(true)
    expect(store.todayRecord.tasks.some((t) => t.habitId === habit.id)).toBe(true)
  })
})
