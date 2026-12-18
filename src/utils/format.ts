import dayjs from 'dayjs'

export const formatDateTime = (ts: number): string => dayjs(ts).format('YYYY-MM-DD HH:mm')

export const formatDate = (ts: number): string => dayjs(ts).format('YYYY-MM-DD')

export const formatTime = (ts: number): string => dayjs(ts).format('HH:mm')

export const formatMonthDay = (ts: number): string => dayjs(ts).format('MM-DD')

// 列表场景的相对时间
export const formatRelative = (ts: number): string => {
  const diff = Date.now() - ts
  if (diff < 60 * 1000) return '刚刚'
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))} 分钟前`

  const target = dayjs(ts)
  if (target.isSame(dayjs(), 'day')) return `今天 ${target.format('HH:mm')}`
  if (target.isSame(dayjs().subtract(1, 'day'), 'day')) return `昨天 ${target.format('HH:mm')}`
  return target.format('MM-DD HH:mm')
}

// 备忘时间：今天 09:00 / 明天 09:00 / 12月25日 09:00
export const formatRemind = (ts: number): string => {
  const target = dayjs(ts)
  const today = dayjs()
  let label: string
  if (target.isSame(today, 'day')) label = '今天'
  else if (target.isSame(today.add(1, 'day'), 'day')) label = '明天'
  else if (target.isSame(today.subtract(1, 'day'), 'day')) label = '昨天'
  else label = target.format('M月D日')
  return `${label} ${target.format('HH:mm')}`
}

// 手机号脱敏展示
export const maskPhone = (phone: string): string => {
  if (!phone || phone.length < 7) return phone
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}
