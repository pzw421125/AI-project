import React from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import styles from './index.module.scss'

interface TabItem {
  pagePath: string
  text: string
  mark: string
}

const TABS: TabItem[] = [
  { pagePath: '/pages/home/index', text: '备忘', mark: '记' },
  { pagePath: '/pages/calculator/index', text: '计算器', mark: '算' },
  { pagePath: '/pages/score/index', text: '积分器', mark: '积' },
  { pagePath: '/pages/mine/index', text: '我的', mark: '我' }
]

const currentRoute = (): string => {
  const pages = Taro.getCurrentPages()
  const last = pages[pages.length - 1] as { route?: string } | undefined
  return last && last.route ? last.route : ''
}

interface CustomTabBarState {
  selected: number
}

/**
 * 自定义底部导航：备忘 / 计算器 / 我的
 */
export default class CustomTabBar extends React.Component<{}, CustomTabBarState> {
  constructor(props: {}) {
    super(props)
    const route = currentRoute()
    const index = TABS.findIndex((item) => item.pagePath === `/${route}`)
    this.state = { selected: index >= 0 ? index : 0 }
  }

  setSelected = (index: number) => {
    this.setState({ selected: index })
  }

  handleTap = (index: number) => {
    if (index === this.state.selected) return
    this.setState({ selected: index })
    Taro.switchTab({ url: TABS[index].pagePath })
  }

  render() {
    const { selected } = this.state
    return (
      <View className={styles.tabBar}>
        {TABS.map((item, index) => {
          const active = index === selected
          return (
            <View key={item.pagePath} className={styles.tabItem} onClick={() => this.handleTap(index)}>
              <View className={`${styles.mark} ${active ? styles.markActive : ''}`}>
                <Text className={`${styles.markText} ${active ? styles.markTextActive : ''}`}>{item.mark}</Text>
              </View>
              <Text className={`${styles.label} ${active ? styles.labelActive : ''}`}>{item.text}</Text>
            </View>
          )
        })}
      </View>
    )
  }
}
