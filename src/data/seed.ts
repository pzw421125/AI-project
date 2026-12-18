import dayjs from 'dayjs'
import { DB, Memo } from '@/types'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

/** 相对今天第 offset 天的某个时刻，用于演示日历与过期状态 */
const atDay = (offset: number, hour: number, minute = 0): number =>
  dayjs().add(offset, 'day').hour(hour).minute(minute).second(0).millisecond(0).valueOf()

/**
 * 个人备忘示例数据
 */
export const createSeedData = (): DB => {
  const now = Date.now()

  const memo = (params: {
    id: string
    title: string
    content: string
    tags: string[]
    pinned?: boolean
    completed?: boolean
    archived?: boolean
    remindAt?: number
    createdAt: number
    updatedAt: number
  }): Memo => ({
    id: params.id,
    title: params.title,
    content: params.content,
    tags: params.tags,
    pinned: params.pinned || false,
    completed: params.completed || false,
    archived: params.archived || false,
    createdAt: params.createdAt,
    updatedAt: params.updatedAt,
    remindAt: params.remindAt
  })

  const memos: Memo[] = [
    memo({
      id: 'memo_1',
      title: '本周待办',
      content:
        '1. 周三前提交季度总结\n2. 周五前整理报销材料\n3. 给阳台的绿植浇水\n4. 下班路上取快递\n5. 周末给家里打个电话',
      tags: ['工作', '生活'],
      pinned: true,
      remindAt: atDay(0, 18, 0),
      createdAt: now - 2 * DAY,
      updatedAt: now - 1 * HOUR
    }),
    memo({
      id: 'memo_2',
      title: '读书清单',
      content:
        '这个月想读完三本书：\n\n《认知觉醒》\n《纳瓦尔宝典》\n《被讨厌的勇气》\n\n每天睡前读 30 分钟，读完一本就在标题前打勾。',
      tags: ['阅读', '成长'],
      remindAt: atDay(1, 21, 0),
      createdAt: now - 3 * DAY,
      updatedAt: now - 4 * HOUR
    }),
    memo({
      id: 'memo_3',
      title: '旅行准备清单',
      content:
        '证件：身份证、银行卡、少量现金\n电子：手机充电器、充电宝、耳机\n衣物：薄外套、舒适运动鞋、换洗衣物\n其他：雨伞、常用药、保温杯\n\n出发前一天再核对一次天气和车次。',
      tags: ['旅行', '清单'],
      pinned: true,
      remindAt: atDay(3, 9, 0),
      createdAt: now - 5 * DAY,
      updatedAt: now - 1 * DAY
    }),
    memo({
      id: 'memo_4',
      title: '健身打卡',
      content: '周一、周三、周五各安排 30 分钟运动。\n\n热身 5 分钟\n力量训练 15 分钟\n拉伸 10 分钟\n\n运动后记得补充水分。',
      tags: ['健康'],
      remindAt: atDay(1, 7, 30),
      createdAt: now - 6 * DAY,
      updatedAt: now - 1 * DAY - 2 * HOUR
    }),
    memo({
      id: 'memo_5',
      title: '妈妈的生日礼物',
      content: '已经选好一条围巾，颜色是浅灰色。\n\n还需要准备一张手写卡片，生日当天提前订好蛋糕。',
      tags: ['生活', '礼物'],
      completed: true,
      remindAt: atDay(-1, 12, 0),
      createdAt: now - 8 * DAY,
      updatedAt: now - 2 * DAY
    }),
    memo({
      id: 'memo_6',
      title: '番茄牛腩做法',
      content:
        '食材：牛腩 500g、番茄 3 个、洋葱半个、姜片、八角、生抽、盐。\n\n步骤：\n1. 牛腩切块冷水下锅焯水，捞出洗净。\n2. 番茄去皮切块，洋葱切丝。\n3. 锅中放油，炒香洋葱和姜片，加入番茄炒出汁。\n4. 放入牛腩和八角，加热水没过食材。\n5. 小火炖 60 分钟，出锅前加盐调味。\n\n下次可以少放一点盐，番茄可以再多一个。',
      tags: ['厨房', '菜谱'],
      createdAt: now - 9 * DAY,
      updatedAt: now - 3 * DAY
    }),
    memo({
      id: 'memo_7',
      title: '学习计划',
      content:
        '每周完成两节线上课程，周末整理一次笔记。\n\n重点练习：\n- 每天 20 分钟听力\n- 每周写一段英文小结\n- 遇到生词先记到生词本，周末统一复习',
      tags: ['学习', '成长'],
      createdAt: now - 12 * DAY,
      updatedAt: now - 4 * DAY
    }),
    memo({
      id: 'memo_8',
      title: '旧物整理',
      content: '衣柜：按季节分类，超过一年没穿的衣服单独放一箱。\n书桌：只留常用的文具，其余收进抽屉。\n纸箱：拆平后放到储物间。',
      tags: ['生活'],
      archived: true,
      createdAt: now - 20 * DAY,
      updatedAt: now - 10 * DAY
    }),
    memo({
      id: 'memo_9',
      title: '年度总结提纲',
      content:
        '一、今年完成的三件事\n二、印象最深的旅行\n三、值得继续保持的习惯\n四、明年想尝试的新事物\n五、给明年的自己写一句话',
      tags: ['工作', '总结'],
      completed: true,
      createdAt: now - 15 * DAY,
      updatedAt: now - 6 * DAY
    }),
    memo({
      id: 'memo_10',
      title: '电影待看',
      content: '《海蒂和爷爷》\n《心灵奇旅》\n《白日梦想家》\n\n周末选一部，准备好零食和热茶。',
      tags: ['娱乐'],
      remindAt: atDay(-1, 20, 0),
      createdAt: now - 4 * DAY,
      updatedAt: now - 3 * DAY - 3 * HOUR
    })
  ]

  return {
    version: 4,
    memos,
    calcHistory: [],
    scoreSessions: [],
    images: []
  }
}
