export type MealItem = {
  id: string
  name: string
  weight: number
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type HistoryEntry = {
  id: string
  mealId: string
  mealName: string
  eatenAt: string
}

export type Settings = {
  recentAvoidDays: number
}

export type MealWheelData = {
  meals: MealItem[]
  history: HistoryEntry[]
  settings: Settings
}

export type WheelPick = {
  meal: MealItem | null
  candidates: MealItem[]
  avoided: MealItem[]
  relaxedAvoidance: boolean
}

export type MealWheelApi = {
  loadData: () => Promise<MealWheelData>
  saveData: (data: MealWheelData) => Promise<MealWheelData>
}

declare global {
  interface Window {
    mealWheel?: MealWheelApi
  }
}
