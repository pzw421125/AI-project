import dayjs from 'dayjs'
import { Solar } from 'lunar-javascript'

export interface DayInfo {
  /** 公历日期，格式 YYYY-MM-DD */
  date: string
  /** 节日或节气名称，没有则为空 */
  festival: string
  /** 格子里的农历小字：初一显示月份，其余显示日期 */
  lunarText: string
}

/**
 * 取某一天的节日与农历信息：
 * 公历节日（元旦、国庆…）优先，其次农历节日（春节、中秋…）与节气（清明、冬至…）
 */
export const dayInfoOf = (date: Date): DayInfo => {
  const solar = Solar.fromDate(date)
  const lunar = solar.getLunar()
  const solarFestivals = solar.getFestivals()
  const lunarFestivals = lunar.getFestivals()
  const jieQi = lunar.getJieQi()
  const festival = solarFestivals[0] || lunarFestivals[0] || jieQi || ''
  const dayText = lunar.getDayInChinese()
  const lunarText = dayText === '初一' ? `${lunar.getMonthInChinese()}月` : dayText
  return {
    date: dayjs(date).format('YYYY-MM-DD'),
    festival,
    lunarText
  }
}

/** 日历上展示的农历小字，节日时优先展示节日名 */
export const dayBadgeText = (info: DayInfo): string => info.festival || info.lunarText

/** 某月日历需要的 42 个格子（含上月与下月补位） */
export const buildMonthGrid = (month: string): DayInfo[] => {
  const first = dayjs(`${month}-01`)
  const start = first.startOf('week')
  const list: DayInfo[] = []
  for (let i = 0; i < 42; i += 1) {
    list.push(dayInfoOf(start.add(i, 'day').toDate()))
  }
  return list
}
