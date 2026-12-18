import React, { useMemo, useState } from 'react'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh, useShareAppMessage } from '@tarojs/taro'
import dayjs from 'dayjs'
import { fetchAllMemos, fetchAllTags, toggleMemoCompleted } from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { Memo, MemoFilter } from '@/types'
import { APP_NAME } from '@/config/constants'
import { filterLabel } from '@/utils/memo'
import { formatDate } from '@/utils/format'
import { dayInfoOf } from '@/utils/lunar'
import { syncTabBarSelected } from '@/utils/tabbar'
import MemoCard from '@/components/MemoCard'
import MemoCalendar from '@/components/MemoCalendar'
import EmptyState from '@/components/EmptyState'
import classnames from 'classnames'
import styles from './index.module.scss'

const FILTERS: MemoFilter[] = ['all', 'active', 'done', 'archived']

const matchKeyword = (memo: Memo, keyword: string): boolean => {
  const key = keyword.trim().toLowerCase()
  if (!key) return true
  return [memo.title, memo.content, memo.tags.join(' ')].join(' ').toLowerCase().indexOf(key) > -1
}

const matchFilter = (memo: Memo, filter: MemoFilter): boolean => {
  if (filter === 'archived') return memo.archived
  if (memo.archived) return false
  if (filter === 'active') return !memo.completed
  if (filter === 'done') return memo.completed
  return true
}

export default function HomePage() {
  const [memos, setMemos] = useState<Memo[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [filter, setFilter] = useState<MemoFilter>('all')
  const [tag, setTag] = useState('全部标签')
  const [keyword, setKeyword] = useState('')
  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'))
  const [selected, setSelected] = useState(dayjs().format('YYYY-MM-DD'))
  const [loading, setLoading] = useState(true)

  useShareAppMessage(() => ({
    title: `${APP_NAME} · 轻量记录，本地保存`,
    path: '/pages/home/index'
  }))

  const load = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      const [list, tagList] = await Promise.all([fetchAllMemos(), fetchAllTags()])
      setMemos(list)
      setTags(tagList)
      if (tag !== '全部标签' && tagList.indexOf(tag) === -1) {
        setTag('全部标签')
      }
      syncTabBarSelected(0)
    } catch (error) {
      console.error('[Home] 加载失败', error)
      Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    load()
  })

  usePullDownRefresh(async () => {
    await load()
    Taro.stopPullDownRefresh()
  })

  const countOf = (item: MemoFilter): number => {
    if (item === 'archived') return memos.filter((memo) => memo.archived).length
    return memos.filter((memo) => !memo.archived && matchFilter(memo, item)).length
  }

  const filtered = memos.filter((memo) => {
    if (!matchFilter(memo, filter)) return false
    if (tag !== '全部标签' && memo.tags.indexOf(tag) === -1) return false
    return matchKeyword(memo, keyword)
  })

  const todoCount = memos.filter((memo) => !memo.archived && !memo.completed).length

  const marks = useMemo(() => {
    const map: Record<string, number> = {}
    memos.forEach((memo) => {
      if (!memo.remindAt) return
      const key = dayjs(memo.remindAt).format('YYYY-MM-DD')
      map[key] = (map[key] || 0) + 1
    })
    return map
  }, [memos])

  const dayMemos = useMemo(
    () =>
      memos
        .filter((memo) => !!memo.remindAt && dayjs(memo.remindAt).format('YYYY-MM-DD') === selected)
        .sort((a, b) => (a.remindAt || 0) - (b.remindAt || 0)),
    [memos, selected]
  )

  const selectedInfo = dayInfoOf(dayjs(selected).toDate())

  const changeMonth = (delta: number) => {
    const next = dayjs(`${month}-01`).add(delta, 'month')
    const nextMonth = next.format('YYYY-MM')
    const today = dayjs()
    setMonth(nextMonth)
    setSelected(
      today.format('YYYY-MM') === nextMonth ? today.format('YYYY-MM-DD') : next.format('YYYY-MM-DD')
    )
  }

  const handleSelectDay = (date: string) => {
    setSelected(date)
    if (date.slice(0, 7) !== month) setMonth(date.slice(0, 7))
  }

  const goToday = () => {
    const today = dayjs()
    setMonth(today.format('YYYY-MM'))
    setSelected(today.format('YYYY-MM-DD'))
  }

  const goCreateOnDay = () => Taro.navigateTo({ url: `/pages/memo/edit/index?date=${selected}` })

  const handleToggle = async (memo: Memo) => {
    try {
      await toggleMemoCompleted(memo.id)
      await load()
    } catch (error) {
      console.error('[Home] 切换完成状态失败', error)
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const goEdit = () => Taro.navigateTo({ url: '/pages/memo/edit/index' })
  const goDetail = (id: string) => Taro.navigateTo({ url: `/pages/memo/detail/index?id=${id}` })

  const emptyText = () => {
    if (keyword) return { title: '没有找到相关备忘', desc: '换个关键词试试' }
    if (filter === 'archived') return { title: '暂无归档备忘', desc: '归档后的备忘会放在这里' }
    if (filter === 'done') return { title: '暂无已完成备忘', desc: '完成待办后会显示在这里' }
    if (filter === 'active') return { title: '待办已清空', desc: '新建一条备忘，记录接下来要做的事' }
    return { title: '还没有备忘', desc: '随手记下想法、清单和待办' }
  }

  return (
    <View className={styles.page}>
      <View className={styles.header}>
        <View className={styles.headerTop}>
          <View>
            <Text className={styles.appName}>{APP_NAME}</Text>
            <Text className={styles.slogan}>今天想记点什么？</Text>
          </View>
          <View className={styles.headerActions}>
            <View className={styles.dateBadge}>
              <Text className={styles.dateText}>{formatDate(Date.now())}</Text>
            </View>
            <View
              className={styles.viewBtn}
              onClick={() => setView(view === 'list' ? 'calendar' : 'list')}
            >
              {view === 'list' ? (
                <View className={styles.calendarIcon}>
                  <View className={styles.calendarIconBar} />
                </View>
              ) : (
                <View className={styles.listIcon}>
                  <View className={styles.listIconLine} />
                  <View className={styles.listIconLine} />
                  <View className={styles.listIconLine} />
                </View>
              )}
              <Text className={styles.viewBtnText}>{view === 'list' ? '日历' : '列表'}</Text>
            </View>
          </View>
        </View>

        {view === 'list' ? (
          <View className={styles.searchBox}>
            <Text className={styles.searchMark}>搜</Text>
            <Input
              className={styles.searchInput}
              value={keyword}
              placeholder="搜索标题、正文或标签"
              placeholderStyle="color: #b7bdc8"
              onInput={(event) => setKeyword(event.detail.value)}
            />
            {keyword ? (
              <Text className={styles.searchClear} onClick={() => setKeyword('')}>
                ×
              </Text>
            ) : null}
          </View>
        ) : null}

        <View className={styles.summaryRow}>
          <Text className={styles.summaryText}>共 {memos.length} 条备忘</Text>
          <Text className={styles.summaryDot}>·</Text>
          <Text className={styles.summaryText}>{todoCount} 条待办</Text>
        </View>
      </View>

      {view === 'calendar' ? (
        <View>
          <MemoCalendar
            month={month}
            selected={selected}
            marks={marks}
            onPrev={() => changeMonth(-1)}
            onNext={() => changeMonth(1)}
            onSelect={handleSelectDay}
            onToday={goToday}
          />

          <View className={styles.dayBar}>
            <Text className={styles.dayTitle}>{dayjs(selected).format('M月D日')}</Text>
            {selectedInfo.festival ? (
              <Text className={styles.dayFestival}>{selectedInfo.festival}</Text>
            ) : null}
            <Text className={styles.dayCount}>{dayMemos.length} 条备忘</Text>
          </View>

          <View className={styles.list}>
            {dayMemos.length > 0 ? (
              dayMemos.map((memo) => (
                <MemoCard
                  key={memo.id}
                  memo={memo}
                  onClick={() => goDetail(memo.id)}
                  onToggle={() => handleToggle(memo)}
                />
              ))
            ) : (
              <EmptyState
                title="这天还没有备忘"
                desc="给备忘设置时间，就会出现在日历里"
                actionText="新建备忘"
                onAction={goCreateOnDay}
              />
            )}
          </View>
        </View>
      ) : (
        <View>
          <View className={styles.filterCard}>
            {FILTERS.map((item) => (
              <View
                key={item}
                className={classnames(styles.filterItem, filter === item && styles.filterItemActive)}
                onClick={() => setFilter(item)}
              >
                <Text
                  className={classnames(styles.filterText, filter === item && styles.filterTextActive)}
                >
                  {filterLabel(item)}
                </Text>
                <Text
                  className={classnames(styles.filterCount, filter === item && styles.filterCountActive)}
                >
                  {countOf(item)}
                </Text>
              </View>
            ))}
          </View>

          {tags.length > 0 ? (
            <ScrollView scrollX className={styles.tagScroll}>
              <View className={styles.tagRow}>
                {(['全部标签'] as string[]).concat(tags).map((item) => (
                  <View
                    key={item}
                    className={classnames(styles.tagChip, tag === item && styles.tagChipActive)}
                    onClick={() => setTag(item)}
                  >
                    <Text
                      className={classnames(styles.tagChipText, tag === item && styles.tagChipTextActive)}
                    >
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : null}

          <View className={styles.list}>
            {loading ? (
              <View className={styles.loading}>加载中...</View>
            ) : filtered.length > 0 ? (
              filtered.map((memo) => (
                <MemoCard
                  key={memo.id}
                  memo={memo}
                  onClick={() => goDetail(memo.id)}
                  onToggle={() => handleToggle(memo)}
                />
              ))
            ) : (
              <EmptyState
                title={emptyText().title}
                desc={emptyText().desc}
                actionText={filter === 'archived' ? undefined : '新建备忘'}
                onAction={filter === 'archived' ? undefined : goEdit}
              />
            )}
          </View>
        </View>
      )}

      <View className={styles.fab} onClick={goEdit}>
        <Text className={styles.fabText}>＋</Text>
      </View>
    </View>
  )
}
