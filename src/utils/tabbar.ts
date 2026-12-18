import Taro from '@tarojs/taro'

interface CustomTabBarInstance {
  setSelected?: (index: number) => void
}

/**
 * 同步自定义 TabBar 的选中态。
 * 自定义 TabBar 在每个 Tab 页面各有一个实例，页面 onShow 时按角色下标同步一次，
 * 避免首次进入非首页时高亮错误。
 */
export function syncTabBarSelected(index: number): void {
  try {
    const page = Taro.getCurrentInstance().page
    if (!page) return
    const tabbar = Taro.getTabBar<CustomTabBarInstance>(page)
    if (tabbar && typeof tabbar.setSelected === 'function') {
      tabbar.setSelected(index)
    }
  } catch (error) {
    console.error('[TabBar] 同步选中态失败', error)
  }
}
