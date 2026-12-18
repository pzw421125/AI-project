import React, { useState } from 'react'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import {
  addCalcRecord,
  clearCalcHistory,
  createMemo,
  deleteCalcRecord,
  fetchAllMemos,
  fetchCalcHistory,
  updateCalcRecordNote
} from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { CalcRecord } from '@/types'
import {
  countChar,
  evaluateExpression,
  formatExpression,
  isOperatorChar,
  tailNumber
} from '@/utils/expression'
import { formatRelative } from '@/utils/format'
import { syncTabBarSelected } from '@/utils/tabbar'
import EmptyState from '@/components/EmptyState'
import classnames from 'classnames'
import styles from './index.module.scss'

type KeyType = 'number' | 'operator' | 'function' | 'action'

interface KeyItem {
  key: string
  label: string
  type: KeyType
}

interface Equation {
  expression: string
  result: string
}

const pad2 = (value: number): string => (value < 10 ? `0${value}` : `${value}`)

const historyMemoTitle = (time: number): string => {
  const date = new Date(time)
  return `计算历史-${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`
}

const KEY_ROWS: KeyItem[][] = [
  [
    { key: 'clear', label: 'C', type: 'action' },
    { key: '(', label: '(', type: 'function' },
    { key: ')', label: ')', type: 'function' },
    { key: 'backspace', label: '⌫', type: 'action' }
  ],
  [
    { key: '7', label: '7', type: 'number' },
    { key: '8', label: '8', type: 'number' },
    { key: '9', label: '9', type: 'number' },
    { key: '÷', label: '÷', type: 'operator' }
  ],
  [
    { key: '4', label: '4', type: 'number' },
    { key: '5', label: '5', type: 'number' },
    { key: '6', label: '6', type: 'number' },
    { key: '×', label: '×', type: 'operator' }
  ],
  [
    { key: '1', label: '1', type: 'number' },
    { key: '2', label: '2', type: 'number' },
    { key: '3', label: '3', type: 'number' },
    { key: '-', label: '-', type: 'operator' }
  ],
  [
    { key: '%', label: '%', type: 'function' },
    { key: '0', label: '0', type: 'number' },
    { key: '.', label: '.', type: 'number' },
    { key: '+', label: '+', type: 'operator' }
  ]
]

const MEMO_TITLE_LIMIT = 40
const MEMO_CONTENT_LIMIT = 2000

const truncate = (text: string, limit: number): string =>
  text.length > limit ? `${text.slice(0, limit - 1)}…` : text

/** 追加小数点：同一数字内只保留一个 */
const appendDecimal = (raw: string): string => {
  const tail = tailNumber(raw)
  if (tail.indexOf('.') > -1) return raw
  if (!tail) return `${raw}0.`
  return `${raw}.`
}

export default function CalculatorPage() {
  const [expression, setExpression] = useState('')
  const [equation, setEquation] = useState<Equation | null>(null)
  const [hint, setHint] = useState('')
  const [history, setHistory] = useState<CalcRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState('')
  const [noteDraft, setNoteDraft] = useState('')

  useShareAppMessage(() => ({
    title: '计算器 · 带历史备注，可一键存进备忘录',
    path: '/pages/calculator/index'
  }))
  const [noteSaving, setNoteSaving] = useState(false)
  const [memoSaving, setMemoSaving] = useState(false)
  const [saveAllOpen, setSaveAllOpen] = useState(false)
  const [saveAllTitle, setSaveAllTitle] = useState('')
  const [savingRecordId, setSavingRecordId] = useState('')

  const loadHistory = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      const list = await fetchCalcHistory()
      setHistory(list)
      syncTabBarSelected(1)
    } catch (error) {
      console.error('[Calc] 加载历史失败', error)
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    loadHistory()
  })

  const showHint = (message: string) => {
    setHint(message)
    Taro.showToast({ title: message, icon: 'none' })
  }

  /** 结果区当前展示的算式 */
  const currentRaw = equation ? equation.expression : expression
  const displayText = formatExpression(currentRaw)

  const handleDigit = (digit: string) => {
    setHint('')
    if (equation) {
      setEquation(null)
      setExpression(digit === '.' ? '0.' : digit)
      return
    }
    if (digit === '.') {
      const last = expression[expression.length - 1]
      if (last === ')' || last === '%') {
        setExpression(`${expression}×0.`)
        return
      }
      setExpression(appendDecimal(expression))
      return
    }
    const last = expression[expression.length - 1]
    if (last === ')' || last === '%') {
      // 数字紧跟在右括号或百分号后时补一个乘号
      setExpression(`${expression}×${digit}`)
      return
    }
    const tail = tailNumber(expression)
    if (tail === '0') {
      // 避免出现 00、01 这类无效前导零
      setExpression(`${expression.slice(0, -1)}${digit}`)
      return
    }
    setExpression(`${expression}${digit}`)
  }

  const handleOperator = (operator: string) => {
    setHint('')
    if (equation) {
      if (equation.result.indexOf('e') > -1) {
        showHint('结果过大，不适合继续计算')
        return
      }
      setEquation(null)
      setExpression(`${equation.result}${operator}`)
      return
    }
    if (!expression) {
      if (operator === '-') setExpression('-')
      return
    }
    const last = expression[expression.length - 1]
    if (isOperatorChar(last)) {
      // 连按运算符时替换上一个；允许 5×-3 这种负数写法
      setExpression(operator === '-' ? `${expression}${operator}` : `${expression.slice(0, -1)}${operator}`)
      return
    }
    if (last === '(') {
      if (operator === '-') setExpression(`${expression}${operator}`)
      return
    }
    if (last === '.') {
      setExpression(`${expression}0${operator}`)
      return
    }
    setExpression(`${expression}${operator}`)
  }

  const handleParen = (paren: '(' | ')') => {
    setHint('')
    const base = equation ? equation.result : expression
    if (equation) setEquation(null)

    if (paren === '(') {
      if (!base) {
        setExpression('(')
        return
      }
      const last = base[base.length - 1]
      if (last === '(' || isOperatorChar(last)) {
        setExpression(`${base}(`)
        return
      }
      setExpression(`${base}×(`)
      return
    }

    const open = countChar(base, '(')
    const close = countChar(base, ')')
    if (open <= close) {
      showHint('没有需要闭合的左括号')
      return
    }
    const last = base[base.length - 1]
    if (!last || last === '(' || isOperatorChar(last)) {
      showHint('右括号前需要完整的数字')
      return
    }
    setExpression(`${base})`)
  }

  const handlePercent = () => {
    setHint('')
    const base = equation ? equation.result : expression
    if (equation) setEquation(null)
    if (!base) return
    const last = base[base.length - 1]
    if (!(last >= '0' && last <= '9') && last !== ')' && last !== '%') return
    setExpression(`${base}%`)
  }

  const handleBackspace = () => {
    setHint('')
    if (equation) {
      setExpression(equation.result)
      setEquation(null)
      return
    }
    setExpression(expression.slice(0, -1))
  }

  const handleClear = () => {
    setHint('')
    setEquation(null)
    setExpression('')
  }

  const handleEquals = async () => {
    if (equation) return
    if (!expression) {
      showHint('请先输入算式')
      return
    }
    const result = evaluateExpression(expression)
    if (!result.ok) {
      showHint(result.error)
      return
    }
    setHint('')
    setEquation({ expression, result: result.value })
    setExpression(result.value)
    try {
      await addCalcRecord(expression, result.value)
      setHistory(await fetchCalcHistory())
    } catch (error) {
      console.error('[Calc] 保存历史失败', error)
    }
  }

  const handleKey = (item: KeyItem) => {
    if (item.type === 'number') {
      handleDigit(item.key)
      return
    }
    if (item.type === 'operator') {
      handleOperator(item.key)
      return
    }
    if (item.key === 'clear') {
      handleClear()
      return
    }
    if (item.key === 'backspace') {
      handleBackspace()
      return
    }
    if (item.key === '(' || item.key === ')') {
      handleParen(item.key)
      return
    }
    if (item.key === '%') {
      handlePercent()
    }
  }

  const handleFill = (record: CalcRecord) => {
    setExpression(record.expression)
    setEquation({ expression: record.expression, result: record.result })
    setHint('')
    Taro.showToast({ title: '已回填到计算区', icon: 'none' })
  }

  const handleDelete = async (record: CalcRecord) => {
    try {
      await deleteCalcRecord(record.id)
      if (editingId === record.id) closeNoteEditor()
      setHistory(await fetchCalcHistory())
      Taro.showToast({ title: '已删除', icon: 'none' })
    } catch (error) {
      console.error('[Calc] 删除历史失败', error)
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handleClearHistory = async () => {
    if (history.length === 0) {
      Taro.showToast({ title: '暂无计算记录', icon: 'none' })
      return
    }
    const res = await Taro.showModal({
      title: '清空计算历史',
      content: `将删除全部 ${history.length} 条计算记录，删除后不可恢复。确定继续吗？`,
      confirmText: '清空',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await clearCalcHistory()
      setHistory([])
      Taro.showToast({ title: '已清空', icon: 'none' })
    } catch (error) {
      console.error('[Calc] 清空历史失败', error)
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const openNoteEditor = (record: CalcRecord) => {
    setEditingId(record.id)
    setNoteDraft(record.note || '')
  }

  const closeNoteEditor = () => {
    setEditingId('')
    setNoteDraft('')
  }

  const handleSaveNote = async () => {
    if (!editingId || noteSaving) return
    setNoteSaving(true)
    try {
      await updateCalcRecordNote(editingId, noteDraft)
      setHistory(await fetchCalcHistory())
      closeNoteEditor()
      Taro.showToast({ title: '备注已保存', icon: 'none' })
    } catch (error) {
      console.error('[Calc] 保存备注失败', error)
      Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      setNoteSaving(false)
    }
  }

  const handleSaveRecordToMemo = async (record: CalcRecord) => {
    if (savingRecordId) return
    setSavingRecordId(record.id)
    try {
      const expressionText = formatExpression(record.expression)
      const calculation = `${expressionText} = ${record.result}`
      const note = (record.note || '').trim()
      const lines = [`计算：${calculation}`]
      if (note) lines.push(`备注：${note}`)
      const title = truncate(note || calculation, MEMO_TITLE_LIMIT)
      const content = truncate(lines.join('\n'), MEMO_CONTENT_LIMIT)
      const existing = await fetchAllMemos()
      const duplicated = existing.some(
        (memo) => memo.tags.indexOf('计算') > -1 && memo.title === title && memo.content === content
      )
      if (duplicated) {
        Taro.showToast({ title: '这条已存过备忘', icon: 'none' })
        return
      }
      await createMemo({ title, content, tags: ['计算'], pinned: false })
      Taro.showToast({ title: '已存入备忘', icon: 'success' })
    } catch (error) {
      console.error('[Calc] 单条存入备忘失败', error)
      Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      setSavingRecordId('')
    }
  }

  const handleSaveAllToMemo = () => {
    if (history.length === 0) {
      Taro.showToast({ title: '暂无计算记录', icon: 'none' })
      return
    }
    if (memoSaving) return
    setSaveAllTitle(truncate(historyMemoTitle(Date.now()), MEMO_TITLE_LIMIT))
    setSaveAllOpen(true)
  }

  const handleCancelSaveAll = () => {
    if (memoSaving) return
    setSaveAllOpen(false)
  }

  const handleConfirmSaveAll = async () => {
    if (memoSaving) return
    const title = truncate(saveAllTitle.trim() || historyMemoTitle(Date.now()), MEMO_TITLE_LIMIT)
    setMemoSaving(true)
    try {
      const lines = history.map((item, index) => {
        const base = `${index + 1}. ${formatExpression(item.expression)} = ${item.result}`
        return item.note ? `${base}（备注：${item.note}）` : base
      })
      const content = truncate(lines.join('\n'), MEMO_CONTENT_LIMIT)
      const existing = await fetchAllMemos()
      const duplicated = existing.some(
        (memo) => memo.tags.indexOf('计算') > -1 && memo.title === title && memo.content === content
      )
      if (duplicated) {
        Taro.showToast({ title: '这条备忘已存在', icon: 'none' })
        return
      }
      await createMemo({ title, content, tags: ['计算'], pinned: false })
      setSaveAllOpen(false)
      Taro.showToast({ title: `已存入 ${history.length} 条记录`, icon: 'none' })
    } catch (error) {
      console.error('[Calc] 历史存入备忘失败', error)
      Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      setMemoSaving(false)
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.displayCard}>
        <View className={styles.displayTop}>
          <Text className={styles.displayLabel}>{equation ? '算式 = 结果' : '算式'}</Text>
          <Text className={styles.displayTag}>本地计算</Text>
        </View>
        <ScrollView scrollY className={styles.displayScroll}>
          <Text className={styles.expression}>
            {displayText || '0'}
            {equation ? <Text className={styles.resultInline}> = {equation.result}</Text> : null}
          </Text>
        </ScrollView>
        {hint ? (
          <View className={styles.hintBox}>
            <Text className={styles.hintText}>{hint}</Text>
          </View>
        ) : null}
      </View>

      <View className={styles.keypadCard}>
        {KEY_ROWS.map((row) => (
          <View key={row.map((item) => item.key).join('')} className={styles.keyRow}>
            {row.map((item) => (
              <View
                key={item.key}
                className={classnames(
                  styles.key,
                  item.type === 'number' && styles.keyNumber,
                  item.type === 'operator' && styles.keyOperator,
                  item.type === 'function' && styles.keyFunction,
                  item.type === 'action' && styles.keyAction
                )}
                onClick={() => handleKey(item)}
              >
                <Text
                  className={classnames(
                    styles.keyText,
                    item.type === 'number' && styles.keyNumberText,
                    item.type === 'operator' && styles.keyOperatorText,
                    item.type === 'function' && styles.keyFunctionText,
                    item.type === 'action' && styles.keyActionText
                  )}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        ))}
        <View className={styles.equalsKey} onClick={handleEquals}>
          <Text className={styles.equalsText}>=</Text>
        </View>
        <Text className={styles.keypadTip}>支持连续运算与括号，百分号按除以 100 计算</Text>
      </View>

      <View className={styles.sectionHeader}>
        <View className={styles.sectionTitleRow}>
          <Text className={styles.sectionTitle}>计算历史</Text>
          <Text className={styles.sectionCount}>{history.length} 条</Text>
        </View>
        {history.length > 0 ? (
          <View className={styles.sectionAction} onClick={handleClearHistory}>
            <Text className={styles.sectionActionText}>清空全部</Text>
          </View>
        ) : null}
      </View>

      <View className={styles.savePanel}>
        <View className={styles.savePrimaryBtn} onClick={handleSaveAllToMemo}>
          <Text className={styles.savePrimaryText}>{memoSaving ? '保存中...' : '全部存入备忘录'}</Text>
          <Text className={styles.savePrimarySub}>输入标题，计算过程写进正文</Text>
        </View>
      </View>

      {history.length > 0 ? (
        <Text className={styles.sectionTip}>
          点「存为备忘」单条保存（备注作标题）；上方按钮把全部历史合并成一条备忘
        </Text>
      ) : null}

      {loading ? (
        <View className={styles.loading}>加载中...</View>
      ) : history.length > 0 ? (
        <View className={styles.historyCard}>
          {history.map((item) => (
            <View key={item.id} className={styles.historyItem} onClick={() => handleFill(item)}>
              <View className={styles.historyTop}>
                <Text className={styles.historyExpression}>{formatExpression(item.expression)}</Text>
                <View
                  className={styles.historyDelete}
                  onClick={(event) => {
                    event.stopPropagation()
                    handleDelete(item)
                  }}
                >
                  <Text className={styles.historyDeleteText}>×</Text>
                </View>
              </View>
              <Text className={styles.historyResult}>= {item.result}</Text>
              {item.note ? (
                <View className={styles.historyNote}>
                  <Text className={styles.historyNoteText}>备注：{item.note}</Text>
                </View>
              ) : null}
              {editingId === item.id ? (
                <View className={styles.noteEditor} onClick={(event) => event.stopPropagation()}>
                  <Input
                    className={styles.noteInput}
                    value={noteDraft}
                    maxlength={50}
                    focus
                    placeholder="添加备注，50 字以内"
                    placeholderStyle="color: #c9cdd4"
                    onInput={(event) => setNoteDraft(event.detail.value)}
                    onConfirm={handleSaveNote}
                  />
                  <View className={styles.noteSaveBtn} onClick={handleSaveNote}>
                    <Text className={styles.noteSaveText}>{noteSaving ? '...' : '保存'}</Text>
                  </View>
                </View>
              ) : null}
              <View className={styles.historyBottom}>
                <Text className={styles.historyTime}>{formatRelative(item.createdAt)}</Text>
                <View className={styles.historyActions} onClick={(event) => event.stopPropagation()}>
                  <View
                    className={styles.historyNoteAction}
                    onClick={() => (editingId === item.id ? closeNoteEditor() : openNoteEditor(item))}
                  >
                    <Text className={styles.historyNoteActionText}>{item.note ? '改备注' : '＋ 备注'}</Text>
                  </View>
                  <View
                    className={styles.historyMemoAction}
                    onClick={() => handleSaveRecordToMemo(item)}
                  >
                    <Text className={styles.historyMemoActionText}>
                      {savingRecordId === item.id ? '保存中' : '存为备忘'}
                    </Text>
                  </View>
                  <View className={styles.historyFill} onClick={() => handleFill(item)}>
                    <Text className={styles.historyFillText}>回填</Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View className={styles.emptyCard}>
          <EmptyState title="暂无计算记录" desc="算完之后会自动保存在这里，点击可回填继续计算" />
        </View>
      )}

      {saveAllOpen ? (
        <View className={styles.dialogMask}>
          <View className={styles.dialogCard}>
            <Text className={styles.dialogTitle}>存入备忘录</Text>
            <Text className={styles.dialogDesc}>
              {history.length} 条计算过程会写进正文，输入的内容作为备忘标题
            </Text>
            <Input
              className={styles.dialogInput}
              value={saveAllTitle}
              maxlength={MEMO_TITLE_LIMIT}
              placeholder="给这条备忘起个标题"
              placeholderStyle="color: #c9cdd4"
              onInput={(event) => setSaveAllTitle(event.detail.value)}
            />
            <View className={styles.dialogActions}>
              <View className={styles.dialogCancel} onClick={handleCancelSaveAll}>
                <Text className={styles.dialogCancelText}>取消</Text>
              </View>
              <View className={styles.dialogConfirm} onClick={handleConfirmSaveAll}>
                <Text className={styles.dialogConfirmText}>{memoSaving ? '保存中...' : '保存'}</Text>
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  )
}
