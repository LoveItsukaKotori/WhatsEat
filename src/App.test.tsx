import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { createDefaultMeals } from './defaultMeals'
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

function createData(meals = createDefaultMeals('2026-06-01T00:00:00.000Z')): MealWheelData {
  return {
    meals,
    history: [],
    settings: {
      recentAvoidDays: 7,
    },
  }
}

function mockStorage(initialData: MealWheelData) {
  let savedData = initialData
  const loadData = vi.fn(async () => savedData)
  const saveData = vi.fn(async (data: MealWheelData) => {
    savedData = data
    return savedData
  })

  window.mealWheel = {
    loadData,
    saveData,
  }

  return {
    loadData,
    saveData,
    saved: () => savedData,
  }
}

describe('App', () => {
  it('shows default meals after first load', async () => {
    mockStorage(createData())

    render(<App />)

    const user = userEvent.setup()
    await screen.findByText('吃什么轮盘')
    await user.click(screen.getByRole('button', { name: '菜单' }))

    expect(screen.getByDisplayValue('炒饭')).toBeTruthy()
    expect(screen.getByDisplayValue('麻辣烫')).toBeTruthy()
  })

  it('adds a custom meal through the menu form', async () => {
    const storage = mockStorage(createData())

    render(<App />)

    const user = userEvent.setup()
    await screen.findByText('吃什么轮盘')
    await user.click(screen.getByRole('button', { name: '菜单' }))
    await user.type(screen.getByLabelText('新菜品名称'), '番茄牛腩饭')
    await user.click(screen.getByRole('button', { name: '添加' }))

    await screen.findByDisplayValue('番茄牛腩饭')

    expect(storage.saved().meals[0].name).toBe('番茄牛腩饭')
    expect(storage.saveData).toHaveBeenCalled()
  })

  it('clamps meal weight inputs to the 1-5 range', async () => {
    const storage = mockStorage(createData([meal('rice', '米饭')]))

    render(<App />)

    const user = userEvent.setup()
    await screen.findByText('吃什么轮盘')
    await user.click(screen.getByRole('button', { name: '菜单' }))

    const weightInput = screen.getByLabelText('米饭的权重') as HTMLInputElement

    await user.clear(weightInput)
    await user.type(weightInput, '9')

    await waitFor(() => expect(storage.saved().meals[0].weight).toBe(5))
    expect(weightInput.value).toBe('5')
  })

  it('does not spin disabled meals and records only after confirmation', async () => {
    const storage = mockStorage(createData([meal('rice', '米饭'), meal('noodle', '面条', 3, false)]))

    render(<App />)

    await screen.findByText('吃什么轮盘')
    const candidates = screen.getByLabelText('候选菜品')
    expect(candidates.textContent).toContain('米饭')
    expect(candidates.textContent).not.toContain('面条')

    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: '开始转' }))
    await act(async () => {
      vi.advanceTimersByTime(1600)
    })

    expect(screen.getByTestId('rolling-meal').textContent).toBe('米饭')
    expect(storage.saved().history).toHaveLength(0)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '就吃这个' }))
      await Promise.resolve()
    })

    expect(storage.saved().history).toHaveLength(1)
    expect(storage.saved().history[0].mealName).toBe('米饭')
  })
})
