const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')

const items = [
  'src/pages/order',
  'src/pages/notice',
  'src/pages/housekeeping',
  'src/pages/house',
  'src/pages/message',
  'src/pages/index',
  'src/components/OrderCard',
  'src/components/NoticeCard',
  'src/components/StatusTag',
  'src/components/HkOrderCard',
  'src/components/HkStatusTag',
  'src/utils/order.ts',
  'src/utils/housekeeping.ts',
  'src/utils/subscribe.ts',
  'src/services/push.ts',
  'src/services/cloud.ts',
  'src/config/subscribe.ts',
  'src/pages/login',
  'src/pages/guide',
  'src/pages/service',
  'src/pages/admin',
  'src/pages/info',
  'src/pages/favorites',
  'src/pages/history',
  'src/components/InfoCard',
  'src/utils/info.ts'
]

for (const rel of items) {
  const from = path.join(root, rel)
  if (!fs.existsSync(from)) {
    console.log('[legacy] skip missing', rel)
    continue
  }
  const to = path.join(root, 'legacy', rel)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(from, to)
  console.log('[legacy] moved', rel)
}
