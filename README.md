# 王者皮肤图鉴 · WZRY Skin Atlas

一款面向《王者荣耀》玩家的 Android 英雄皮肤图鉴与收集管理 App。按职业浏览全部英雄与皮肤，用「黑白解锁」的方式记录收集进度，并支持置顶与本地备份。安装包约 3.8 MB，皮肤原画按需从官方 CDN 加载。

## 核心亮点

- **黑白解锁机制**：未拥有的皮肤默认灰度展示，勾选「已拥有」后永久解锁彩色；点击大图右上角眼睛图标可临时彩色预览，返回即恢复黑白，不写入任何标记
- **三层独立标记**：`✓ 已拥有`、`⭐ 想要`、`♥ 置顶` 互不冲突，可自由组合；皮肤置顶会在该英雄的皮肤列表中排到最前，英雄置顶会在图鉴列表中排到最前
- **双通道自动更新**：
  - 数据层：启动时通过 Capacitor 原生网络层拉取官网皮肤清单（约 800 KB），新英雄 / 新皮肤上线后自动同步，内置快照 + 本地缓存兜底
  - 功能层：APK 作为在线壳加载托管页面，功能迭代无需重新下载安装包
- **主页自选展示**：每张皮肤支持设为「主页展示」，卡片与大图同步显示所选皮肤；未拥有灰度、已拥有彩色，默认展示原皮，已做老用户数据迁移
- **全皮肤金光解锁**：某英雄含原皮在内的全部皮肤均勾选「已拥有」后，卡片边框呈现流动金色流光 + 扫光 + 呼吸光晕，角标升级为「✦ 全皮肤」，详情页同步展示
- **Android 返回手势适配**：原生 `OnBackPressedCallback` 与前端路由联动，右滑返回逐级退回上级页面，主页二次确认后才退出，避免误触直接退出应用
- **数据一致性处理**：构建脚本以官方 `zzy_2397` 字段校正职业、修正官方清单中英雄名 / 皮肤名写反与皮肤 ID 重复等异常；结合社区品质分类库补全品质，空品质不再误标「原皮」；补齐 135 款英雄原皮，共 971 个唯一皮肤 ID
- **本地持久化与可迁移**：标记保存在 `localStorage`，支持 JSON 导入导出，签名与包名固定，覆盖安装不丢数据

## 功能一览

| 模块 | 能力 |
|---|---|
| 图鉴浏览 | 按职业（战士 / 法师 / 坦克 / 刺客 / 射手 / 辅助）筛选、英雄名 / 拼音 / 皮肤名搜索、状态筛选、全皮肤金光边框 |
| 英雄详情 | 含原皮在内的全部皮肤画廊、置顶排序、收藏进度角标、英雄名旁一键置顶、全皮肤徽章 |
| 皮肤大图 | 3750×2112 官方原画、左右切换、临时彩色预览、三种独立标记、设为「主页展示」 |
| 我的收集 | 收集进度条、已拥有 / 想要 / 置顶分类、数据导出与导入备份 |
| 数据同步 | 启动时自动同步官方清单（同步解析原皮与品质分类），支持手动刷新，显示同步时间与规模 |

## 技术栈

- **前端**：原生 HTML5 / CSS3 / JavaScript（ES5 兼容写法，无框架依赖，移动端适配）
- **跨端容器**：Capacitor 7 + Android WebView（`CapacitorHttp` 原生网络层绕过跨域限制）
- **构建**：Gradle 8.11.1 + Android Gradle Plugin 8.7.2 + JDK 21 + Android SDK 35
- **数据处理**：Python 3（`scripts/build_catalog.py` 清洗官方清单并生成前端数据）
- **图标与启动图**：Pillow 程序化生成多密度资源（`scripts/make_icons.py`）

## 架构与数据流

```mermaid
flowchart LR
    A[腾讯官网公开清单<br/>heroskinlist.json / herolist.json] --> B[build_catalog.py<br/>修正字段与去重]
    B --> C[www/data/catalog.js<br/>内置快照]
    C --> D[Android APK<br/>WebView]
    E[在线托管页面<br/>功能热更新] --> D
    D --> F[CapacitorHttp 原生请求]
    F -->|启动时同步| A
    F --> G[本地缓存 localStorage]
    G --> H[英雄 / 皮肤标记与置顶]
    A --> I[腾讯云 COS 官方图床<br/>按需加载缩略图与原画]
    I --> D
```

## 版本演进

| 版本 | 说明 | 下载 |
|---|---|---|
| `v1.0` | 首个可用版本：官方清单构建、职业筛选、皮肤画廊、已拥有 / 想要标记、黑白解锁、皮肤与英雄置顶、本地打包壳 | [Release v1.0](../../releases/tag/v1.0) |
| `v1.1` | 新增 `CapacitorHttp` 实时清单同步与本地缓存兜底；改为在线壳架构，支持功能热更新；原生桥 origin 白名单配置 | [Release v1.1](../../releases/tag/v1.1) |
| `v1.2` | Android 返回手势适配，右滑逐级退页，主页二次确认后退出 | —（热更新） |
| `v1.3` | 主页自选展示皮肤、品质与职业数据修复（含元流之子刺客职业纠正） | —（热更新） |
| `v1.4` | 全皮肤金闪闪边框特效、顶栏版本标识、静态资源缓存版本号 | —（热更新） |
| `v1.5` | 补回每位英雄的官方原皮，皮肤总数 836 → 971，实时同步逻辑同步覆盖 | —（热更新） |
| `v1.6` | 主页默认展示原皮、原皮默认已拥有与老用户数据迁移；v1.2～v1.6 功能汇总打包 | [Release v1.6](../../releases/tag/v1.6) |

`v1.2`～`v1.5` 为在线壳热更新迭代，无需重装 APK；Release 中附带对应版本已签名 APK。

## 本地构建

```bash
# 1. 安装前端依赖
npm install

# 2. （可选）重新拉取官方清单并生成前端数据
#    将最新 heroskinlist.json、herolist.json 放入 data/ 后执行
npm run build:data

# 3. 同步资源到 Android 工程
npx cap sync android

# 4. 生成签名密钥（首次，请勿提交到仓库）
keytool -genkeypair -v -keystore android/app/signing/debug.keystore \
  -storepass android -alias androiddebugkey -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=WZRY Skin Atlas, OU=Personal, O=Personal, L=CN, ST=CN, C=CN"

# 5. 编译 Release APK（Windows PowerShell，需 JDK 21 + Android SDK 35）
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
./scripts/build_apk.ps1
```

直接在本地浏览器预览：

```bash
npm run serve   # http://localhost:8080
```

> 签名密钥 `android/app/signing/debug.keystore` 已加入 `.gitignore`。请自行生成并妥善保管， keystore 丢失将无法覆盖安装更新。

## 数据来源与声明

- 英雄 / 皮肤清单来自王者荣耀官网公开数据文件 `https://pvp.qq.com/zlkdatasys/heroskinlist.json` 与 `https://pvp.qq.com/web201605/js/herolist.json`，原皮图片取自官方英雄记录
- 品质分类补充自开源项目 `lengyibai/wzry-database`（`data/skin_classify.json`），用于补全官方清单中缺失的品质字段
- 图片来自腾讯云 COS 官方图床，缩略图 600×600，原画 3750×2112，均按需加载，不随包分发
- 项目未使用任何第三方自建接口
- 英雄与皮肤图片版权归腾讯及关联方所有，本项目仅用于个人学习、研究与非商业用途，请勿分发商用
