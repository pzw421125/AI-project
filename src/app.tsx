import React, { useEffect } from 'react';
import Taro, { useDidShow, useDidHide, useLaunch } from '@tarojs/taro';
import { isEncryptionEnabled, isUnlocked } from '@/services/db';
// 全局样式
import './app.scss';

function App(props) {
  // 可以使用所有的 React Hooks
  useEffect(() => {});

  // 对应 onLaunch：已开启主密码但本次尚未解锁时，先进入解锁页
  useLaunch(() => {
    // 打开右上角菜单的「转发给好友」（朋友圈不开启）
    Taro.showShareMenu({ withShareTicket: false })

    // 新版本发布后检查更新，下载完成时提示重启
    if (Taro.getUpdateManager) {
      const updateManager = Taro.getUpdateManager()
      updateManager.onUpdateReady(() => {
        Taro.showModal({
          title: '发现新版本',
          content: '新版本已经准备好，重启后即可使用',
          confirmText: '立即重启',
          success: (res) => {
            if (res.confirm) updateManager.applyUpdate()
          }
        })
      })
    }

    if (isEncryptionEnabled() && !isUnlocked()) {
      setTimeout(() => {
        Taro.reLaunch({ url: '/pages/unlock/index' });
      }, 0);
    }
  });

  // 对应 onShow
  useDidShow(() => {});

  // 对应 onHide
  useDidHide(() => {});

  return props.children;
}

export default App;
