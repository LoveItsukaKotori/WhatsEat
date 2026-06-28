# 吃什么轮盘

一个本地离线的 Electron 桌面应用，用随机轮盘决定今天吃什么。

## 功能

- 首次启动内置 30 个常见菜品。
- 菜单支持新增、改名、删除、启用/停用。
- 每个菜品支持 1-5 权重，权重越高越容易抽中。
- 默认避开最近 7 天确认吃过的菜品。
- 只有点击“就吃这个”才写入历史记录。
- 历史记录支持删除单条和清空。
- 数据保存在 Electron 的 `userData` 目录下，不上传云端。

## 开发命令

```bash
npm install
npm run dev
npm test
npm run build
npm run dist
```

`npm run dist` 会尝试把 Windows 安装包输出到项目根目录的 `outputs` 文件夹。若网络无法访问 Electron Builder 需要的 GitHub 资源，打包会失败，但开发版和生产构建不受影响。
