import {
  Check,
  Clock3,
  History as HistoryIcon,
  ListPlus,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { CapsuleIcon } from './CapsuleIcon'
import { addHistoryEntry, clampWeight, createId, getWheelPick } from './mealLogic'
import { loadMealData, saveMealData } from './storageClient'
import type { MealItem, MealWheelData } from './types'

type TabId = 'wheel' | 'meals' | 'history' | 'settings'

type SpinResult = {
  meal: MealItem
  relaxedAvoidance: boolean
}

type CapsulePhase = 'idle' | 'shaking' | 'dropping' | 'cracking' | 'revealed'

const tabs: Array<{
  id: TabId
  label: string
  Icon: typeof Utensils
}> = [
  { id: 'wheel', label: '轮盘', Icon: Utensils },
  { id: 'meals', label: '菜单', Icon: ListPlus },
  { id: 'history', label: '历史', Icon: HistoryIcon },
  { id: 'settings', label: '设置', Icon: Settings },
]

function formatDateTime(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function App() {
  const [data, setData] = useState<MealWheelData | null>(null)
  const [activeTab, setActiveTab] = useState<TabId>('wheel')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [isSpinning, setIsSpinning] = useState(false)
  const [rollingMealId, setRollingMealId] = useState<string | null>(null)
  const [spinResult, setSpinResult] = useState<SpinResult | null>(null)
  const [capsulePhase, setCapsulePhase] = useState<CapsulePhase>('idle')
  const [newMealName, setNewMealName] = useState('')
  const [newMealWeight, setNewMealWeight] = useState(3)

  useEffect(() => {
    let ignored = false

    loadMealData()
      .then((loaded) => {
        if (!ignored) {
          setData(loaded)
        }
      })
      .catch(() => {
        if (!ignored) {
          setMessage('数据加载失败')
        }
      })
      .finally(() => {
        if (!ignored) {
          setLoading(false)
        }
      })

    return () => {
      ignored = true
    }
  }, [])

  const previewPick = useMemo(() => {
    if (!data) {
      return null
    }

    return getWheelPick(data, { random: () => 0 })
  }, [data])

  const wheelMeals = previewPick?.candidates ?? []
  const rollingMeal =
    wheelMeals.find((meal) => meal.id === rollingMealId) ?? spinResult?.meal ?? wheelMeals[0] ?? null

  async function persist(nextData: MealWheelData, nextMessage?: string) {
    setData(nextData)

    try {
      const saved = await saveMealData(nextData)
      setData(saved)

      if (nextMessage) {
        setMessage(nextMessage)
      }
    } catch {
      setMessage('保存失败')
    }
  }

  function updateMeal(mealId: string, patch: Partial<MealItem>, nextMessage?: string) {
    if (!data) {
      return
    }

    const now = new Date().toISOString()
    const nextData = {
      ...data,
      meals: data.meals.map((meal) =>
        meal.id === mealId
          ? {
              ...meal,
              ...patch,
              weight: patch.weight === undefined ? meal.weight : clampWeight(patch.weight),
              updatedAt: now,
            }
          : meal,
      ),
    }

    void persist(nextData, nextMessage)
  }

  function handleAddMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!data) {
      return
    }

    const name = newMealName.trim()

    if (!name) {
      setMessage('请输入菜品名称')
      return
    }

    if (data.meals.some((meal) => meal.name.trim() === name)) {
      setMessage('这个菜品已经在菜单里')
      return
    }

    const now = new Date().toISOString()
    const nextMeal: MealItem = {
      id: createId('meal'),
      name,
      weight: clampWeight(newMealWeight),
      enabled: true,
      createdAt: now,
      updatedAt: now,
    }

    setNewMealName('')
    setNewMealWeight(3)
    void persist(
      {
        ...data,
        meals: [nextMeal, ...data.meals],
      },
      '已添加菜品',
    )
  }

  function deleteMeal(mealId: string) {
    if (!data) {
      return
    }

    const nextData = {
      ...data,
      meals: data.meals.filter((meal) => meal.id !== mealId),
    }

    void persist(nextData, '已删除菜品')
  }

  function spinWheel() {
    if (!data || isSpinning) {
      return
    }

    const pick = getWheelPick(data)

    if (!pick.meal) {
      setSpinResult(null)
      setCapsulePhase('idle')
      setMessage('菜单里没有可用菜品')
      return
    }

    const selectedMeal = pick.meal
    setSpinResult(null)
    setIsSpinning(true)
    setCapsulePhase('shaking')
    setRollingMealId(pick.candidates[0]?.id ?? selectedMeal.id)
    setMessage('')

    let tick = 0
    const interval = window.setInterval(() => {
      tick += 1
      const pool = pick.candidates
      const randomIndex = Math.floor(Math.random() * pool.length)
      const nextMeal = tick > 16 ? selectedMeal : pool[randomIndex] ?? selectedMeal
      setRollingMealId(nextMeal.id)
    }, 72)

    window.setTimeout(() => {
      setCapsulePhase('dropping')
    }, 700)

    window.setTimeout(() => {
      window.clearInterval(interval)
      setCapsulePhase('cracking')
    }, 1000)

    window.setTimeout(() => {
      setCapsulePhase('revealed')
      setRollingMealId(selectedMeal.id)
      setSpinResult({
        meal: selectedMeal,
        relaxedAvoidance: pick.relaxedAvoidance,
      })
      setIsSpinning(false)
      setMessage(pick.relaxedAvoidance ? '最近吃过的都在候选里，已自动放宽避重' : '抽签完成')
    }, 1500)
  }

  function confirmMeal() {
    if (!data || !spinResult) {
      return
    }

    void persist(addHistoryEntry(data, spinResult.meal), '已记录到最近吃过')
    setSpinResult(null)
    setCapsulePhase('idle')
  }

  function deleteHistory(historyId: string) {
    if (!data) {
      return
    }

    void persist(
      {
        ...data,
        history: data.history.filter((entry) => entry.id !== historyId),
      },
      '已删除历史记录',
    )
  }

  function clearHistory() {
    if (!data || data.history.length === 0) {
      return
    }

    void persist({ ...data, history: [] }, '历史记录已清空')
  }

  function updateAvoidDays(value: number) {
    if (!data) {
      return
    }

    void persist(
      {
        ...data,
        settings: {
          ...data.settings,
          recentAvoidDays: Math.min(30, Math.max(0, Math.round(value))),
        },
      },
      '设置已保存',
    )
  }

  if (loading) {
    return (
      <main className="shell centered">
        <div className="loading">正在打开菜单</div>
      </main>
    )
  }

  if (!data) {
    return (
      <main className="shell centered">
        <div className="empty-state">数据暂时不可用</div>
      </main>
    )
  }

  const enabledCount = data.meals.filter((meal) => meal.enabled).length
  const recentCount = previewPick?.avoided.length ?? 0
  const history = [...data.history].sort(
    (left, right) => new Date(right.eatenAt).getTime() - new Date(left.eatenAt).getTime(),
  )

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Utensils size={24} aria-hidden="true" />
          </div>
          <div>
            <h1>吃什么轮盘</h1>
            <p>本地离线</p>
          </div>
        </div>

        <nav className="tabs" aria-label="主导航">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={activeTab === id ? 'tab active' : 'tab'}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-stats">
          <div>
            <span>菜品</span>
            <strong>{data.meals.length}</strong>
          </div>
          <div>
            <span>启用</span>
            <strong>{enabledCount}</strong>
          </div>
          <div>
            <span>避重</span>
            <strong>{recentCount}</strong>
          </div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">今日决策</p>
            <h2>{tabs.find((tab) => tab.id === activeTab)?.label}</h2>
          </div>
          {message ? <div className="message" role="status">{message}</div> : null}
        </header>

        {activeTab === 'wheel' ? (
          <section className="wheel-layout" aria-label="轮盘">
            <div className="draw-zone">
              <div className={`capsule-stage capsule-stage--${capsulePhase}`}>
                <div className="draw-track">
                  <span>随机抽取</span>
                  <span>{data.settings.recentAvoidDays} 天避重</span>
                </div>

                <div className="capsule-dome">
                  <div className="capsule-dome-inner">
                    <CapsuleIcon variant="mini" />
                    <CapsuleIcon variant="mini" />
                    <CapsuleIcon variant="mini" />
                  </div>
                </div>

                <button
                  type="button"
                  className="capsule-crank"
                  aria-label="转动把手"
                  tabIndex={-1}
                  onClick={spinWheel}
                  disabled={isSpinning || wheelMeals.length === 0}
                >
                  <RotateCcw size={22} aria-hidden="true" />
                </button>

                <div className="capsule-chute">
                  <div className="capsule-egg">
                    <span className="capsule-egg-label">
                      {capsulePhase === 'shaking' || capsulePhase === 'dropping'
                        ? rollingMeal?.name ?? '...'
                        : ''}
                    </span>
                    <CapsuleIcon variant="full" />
                  </div>
                </div>

                <div className="capsule-reveal">
                  <Sparkles size={20} className="capsule-spark" aria-hidden="true" />
                  <strong data-testid="rolling-meal">
                    {capsulePhase === 'revealed' || spinResult
                      ? rollingMeal?.name ?? '没有可用菜品'
                      : isSpinning
                        ? '正在抽取'
                        : '转动把手开始'}
                  </strong>
                </div>
              </div>

              <div className="candidate-grid" aria-label="候选菜品">
                {wheelMeals.slice(0, 18).map((meal) => (
                  <span
                    key={meal.id}
                    className={meal.id === rollingMeal?.id ? 'active' : undefined}
                  >
                    {meal.name}
                  </span>
                ))}
                {wheelMeals.length > 18 ? <span>+{wheelMeals.length - 18}</span> : null}
              </div>
            </div>

            <div className="action-panel">
              <div className="result-box">
                <span>结果</span>
                <strong data-testid="selected-meal">
                  {spinResult?.meal.name ?? (isSpinning ? '正在转动' : '等待开转')}
                </strong>
                {spinResult?.relaxedAvoidance ? <p>避重范围已自动放宽</p> : null}
              </div>

              <div className="primary-actions">
                <button
                  type="button"
                  className="button primary"
                  onClick={spinWheel}
                  disabled={isSpinning || wheelMeals.length === 0}
                >
                  <RefreshCw size={18} aria-hidden="true" />
                  <span>{spinResult ? '重转' : '开始转'}</span>
                </button>
                <button
                  type="button"
                  className="button success"
                  onClick={confirmMeal}
                  disabled={!spinResult || isSpinning}
                >
                  <Check size={18} aria-hidden="true" />
                  <span>就吃这个</span>
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {activeTab === 'meals' ? (
          <section className="panel" aria-label="菜单管理">
            <form className="add-row" onSubmit={handleAddMeal}>
              <label>
                <span>新菜品名称</span>
                <input
                  aria-label="新菜品名称"
                  value={newMealName}
                  onChange={(event) => setNewMealName(event.target.value)}
                  placeholder="例如：番茄牛腩饭"
                />
              </label>
              <label className="weight-field">
                <span>权重</span>
                <input
                  aria-label="新菜品权重"
                  type="number"
                  min={1}
                  max={5}
                  value={newMealWeight}
                  onChange={(event) => setNewMealWeight(clampWeight(Number(event.target.value)))}
                />
              </label>
              <button type="submit" className="button primary">
                <Plus size={18} aria-hidden="true" />
                <span>添加</span>
              </button>
            </form>

            <div className="meal-list">
              {data.meals.map((meal) => (
                <div key={meal.id} className="meal-row">
                  <label className="toggle">
                    <input
                      aria-label={`${meal.name}启用状态`}
                      type="checkbox"
                      checked={meal.enabled}
                      onChange={(event) =>
                        updateMeal(meal.id, { enabled: event.target.checked }, '菜单已更新')
                      }
                    />
                    <span />
                  </label>
                  <input
                    aria-label={`${meal.name}名称`}
                    value={meal.name}
                    onChange={(event) => updateMeal(meal.id, { name: event.target.value })}
                  />
                  <label className="compact-number">
                    <SlidersHorizontal size={16} aria-hidden="true" />
                    <input
                      aria-label={`${meal.name}的权重`}
                      type="number"
                      min={1}
                      max={5}
                      value={meal.weight}
                      onChange={(event) =>
                        updateMeal(meal.id, { weight: Number(event.target.value) }, '权重已更新')
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label={`删除${meal.name}`}
                    title="删除"
                    onClick={() => deleteMeal(meal.id)}
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === 'history' ? (
          <section className="panel" aria-label="历史记录">
            <div className="panel-actions">
              <button
                type="button"
                className="button ghost danger-text"
                onClick={clearHistory}
                disabled={history.length === 0}
              >
                <Trash2 size={18} aria-hidden="true" />
                <span>清空历史</span>
              </button>
            </div>
            <div className="history-list">
              {history.length === 0 ? (
                <div className="empty-state">还没有确认过菜品</div>
              ) : (
                history.map((entry) => (
                  <div key={entry.id} className="history-row">
                    <Clock3 size={18} aria-hidden="true" />
                    <strong>{entry.mealName}</strong>
                    <span>{formatDateTime(entry.eatenAt)}</span>
                    <button
                      type="button"
                      className="icon-button danger"
                      aria-label={`删除${entry.mealName}记录`}
                      title="删除"
                      onClick={() => deleteHistory(entry.id)}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : null}

        {activeTab === 'settings' ? (
          <section className="panel settings-panel" aria-label="设置">
            <label className="setting-row">
              <span>最近避重天数</span>
              <input
                aria-label="最近避重天数"
                type="number"
                min={0}
                max={30}
                value={data.settings.recentAvoidDays}
                onChange={(event) => updateAvoidDays(Number(event.target.value))}
              />
            </label>
            <div className="setting-readout">
              <span>当前规则</span>
              <strong>{data.settings.recentAvoidDays} 天内确认过的菜品优先避开</strong>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  )
}

export default App
