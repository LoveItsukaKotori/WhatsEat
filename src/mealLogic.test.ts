import { describe, expect, it } from 'vitest'
import {
  addHistoryEntry,
  getWheelPick,
  normalizeData,
  pickWeightedMeal,
  recentMealIds,
} from './mealLogic'
import type { MealItem, MealWheelData } from './types'

function meal(id: string, name: string, weight = 3, enabled = true): MealItem {
  return {
    id,
    name,
    weight,
    enabled,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
  }
}

function data(meals: MealItem[]): MealWheelData {
  return {
    meals,
    history: [],
    settings: {
      recentAvoidDays: 7,
    },
  }
}

describe('meal logic', () => {
  it('selects by weight', () => {
    const selectedEarly = pickWeightedMeal([meal('a', '粥', 1), meal('b', '火锅', 5)], () => 0.1)
    const selectedLate = pickWeightedMeal([meal('a', '粥', 1), meal('b', '火锅', 5)], () => 0.9)

    expect(selectedEarly?.id).toBe('a')
    expect(selectedLate?.id).toBe('b')
  })

  it('excludes meals eaten inside the recent window', () => {
    const ids = recentMealIds(
      [
        {
          id: 'history-1',
          mealId: 'a',
          mealName: '炒饭',
          eatenAt: '2026-06-25T12:00:00.000Z',
        },
        {
          id: 'history-2',
          mealId: 'b',
          mealName: '米线',
          eatenAt: '2026-06-10T12:00:00.000Z',
        },
      ],
      7,
      new Date('2026-06-27T12:00:00.000Z'),
    )

    expect(ids.has('a')).toBe(true)
    expect(ids.has('b')).toBe(false)
  })

  it('relaxes recent avoidance when every enabled meal was eaten recently', () => {
    const pick = getWheelPick(
      {
        ...data([meal('a', '炒饭'), meal('b', '米线')]),
        history: [
          {
            id: 'history-1',
            mealId: 'a',
            mealName: '炒饭',
            eatenAt: '2026-06-26T12:00:00.000Z',
          },
          {
            id: 'history-2',
            mealId: 'b',
            mealName: '米线',
            eatenAt: '2026-06-26T13:00:00.000Z',
          },
        ],
      },
      {
        now: new Date('2026-06-27T12:00:00.000Z'),
        random: () => 0,
      },
    )

    expect(pick.relaxedAvoidance).toBe(true)
    expect(pick.candidates).toHaveLength(2)
    expect(pick.meal?.id).toBe('a')
  })

  it('does not mutate history until a meal is confirmed', () => {
    const source = data([meal('a', '炒饭')])
    const pick = getWheelPick(source, { random: () => 0 })
    const afterSpin = normalizeData(source)

    expect(afterSpin.history).toHaveLength(0)

    const confirmed = addHistoryEntry(source, pick.meal!, '2026-06-27T12:00:00.000Z')

    expect(confirmed.history).toHaveLength(1)
    expect(confirmed.history[0].mealName).toBe('炒饭')
  })
})
