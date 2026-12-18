import React from 'react'
import { View, Text } from '@tarojs/components'
import dayjs from 'dayjs'
import classnames from 'classnames'
import { buildMonthGrid, dayBadgeText } from '@/utils/lunar'
import styles from './index.module.scss'

const WEEK = ['日', '一', '二', '三', '四', '五', '六']

interface MemoCalendarProps {
  /** 当前月份，格式 YYYY-MM */
  month: string
  /** 选中日期，格式 YYYY-MM-DD */
  selected: string
  /** 每天的备忘数量 */
  marks: Record<string, number>
  onPrev: () => void
  onNext: () => void
  onSelect: (date: string) => void
  onToday: () => void
}

export default function MemoCalendar({
  month,
  selected,
  marks,
  onPrev,
  onNext,
  onSelect,
  onToday
}: MemoCalendarProps) {
  const days = buildMonthGrid(month)
  const today = dayjs().format('YYYY-MM-DD')

  return (
    <View className={styles.card}>
      <View className={styles.head}>
        <View className={styles.navBtn} onClick={onPrev}>
          <Text className={styles.navText}>‹</Text>
        </View>
        <Text className={styles.title}>{dayjs(`${month}-01`).format('YYYY 年 M 月')}</Text>
        <View className={styles.navBtn} onClick={onNext}>
          <Text className={styles.navText}>›</Text>
        </View>
        <View className={styles.todayBtn} onClick={onToday}>
          <Text className={styles.todayText}>今天</Text>
        </View>
      </View>

      <View className={styles.weekRow}>
        {WEEK.map((item) => (
          <Text key={item} className={styles.weekText}>
            {item}
          </Text>
        ))}
      </View>

      <View className={styles.grid}>
        {days.map((item) => {
          const inMonth = item.date.slice(0, 7) === month
          const isToday = item.date === today
          const isSelected = item.date === selected
          const count = marks[item.date] || 0
          return (
            <View
              key={item.date}
              className={classnames(
                styles.cell,
                !inMonth && styles.cellMuted,
                count > 0 && styles.cellHasMemo,
                isSelected && styles.cellSelected
              )}
              onClick={() => onSelect(item.date)}
            >
              <Text
                className={classnames(
                  styles.dayNum,
                  count > 0 && styles.dayHasMemo,
                  isToday && styles.dayToday,
                  isSelected && styles.daySelected
                )}
              >
                {Number(item.date.slice(8))}
              </Text>
              <Text
                className={classnames(
                  styles.subText,
                  item.festival && styles.subFestival,
                  isSelected && styles.subSelected
                )}
              >
                {dayBadgeText(item)}
              </Text>
              {count > 0 ? (
                <Text className={classnames(styles.countTag, isSelected && styles.countTagSelected)}>
                  {count} 条待办
                </Text>
              ) : null}
            </View>
          )
        })}
      </View>
    </View>
  )
}
