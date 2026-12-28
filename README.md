# 王者皮肤图鉴 · WZRY Skin Atlas (v1.0)

一款面向《王者荣耀》玩家的 Android 英雄皮肤图鉴与收集管理 App（首个版本）。

## 功能

- 按职业（战士 / 法师 / 坦克 / 刺客 / 射手 / 辅助）浏览 135 位英雄、836 款皮肤
- 英雄名 / 拼音 / 皮肤名搜索与状态筛选
- 皮肤大图查看（3750×2112 官方原画）与左右切换
- 黑白解锁：未拥有皮肤默认灰度，勾选「已拥有」后解锁彩色；右上角眼睛图标支持临时彩色预览
- `✓ 已拥有`、`⭐ 想要`、`♥ 置顶` 三种独立标记，皮肤与英雄均可置顶
- 收集进度统计与 JSON 备份导入导出

## 技术栈

原生 HTML5 / CSS3 / JavaScript + Capacitor 7 + Android WebView + Gradle 8.11.1 + Python 3 数据清洗脚本。

## 数据说明

英雄 / 皮肤清单由 `scripts/build_catalog.py` 基于王者荣耀官网公开数据文件构建，修正了官方数据中的字段写反与 ID 重复问题；图片按需从腾讯云 COS 官方图床加载，不随包分发。图片版权归腾讯及关联方所有，仅用于个人学习研究。

## 构建

```bash
npm install
npm run build:data
npx cap sync android
# 在 Android Studio 中打开 android/ 并 Build APK
```
