export default defineAppConfig({
  lazyCodeLoading: 'requiredComponents',
  pages: [
    'pages/home/index',
    'pages/calculator/index',
    'pages/score/index',
    'pages/mine/index',
    'pages/memo/detail/index',
    'pages/memo/edit/index',
    'pages/about/index',
    'pages/security/index',
    'pages/unlock/index',
    'pages/photos/index',
    'pages/score/setup/index',
    'pages/score/play/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ffffff',
    navigationBarTitleText: '个人备忘',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    custom: true,
    color: '#8a8f99',
    selectedColor: '#2f6bff',
    backgroundColor: '#ffffff',
    borderStyle: 'white',
    list: [
      { pagePath: 'pages/home/index', text: '备忘' },
      { pagePath: 'pages/calculator/index', text: '计算器' },
      { pagePath: 'pages/score/index', text: '积分器' },
      { pagePath: 'pages/mine/index', text: '我的' }
    ]
  }
})
