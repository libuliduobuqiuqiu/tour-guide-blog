# Tour Janet 前端 UI/UX 现状评审与分阶段改造方案（初版）

> 分支：`feat/ui-ux-redesign`  
> 调研依据：`frontend/` 全量代码审计 + 项目级 `ui-ux-pro-max` skill 检索结果（Next.js 16 + React 19 + Tailwind CSS v4）  
> 当前状态：**仅完成只读评审与方案输出，尚未修改任何业务页面代码**。

---

## 0. 项目级 Skill 安装说明

已使用 `npx --yes ui-ux-pro-max-cli init --ai antigravity`（未在全局残留 CLI）将 skill 安装到当前分支的 `.agents/skills/`：

- **磁盘占用**：`.agents/` 合计 **4.6 MB**（172 个文件，含 `ui-ux-pro-max`、`design-system`、`design`、`brand`、`banner-design` 5 个子 skill）。
- **仓库清洁建议**：
  - 评估/改版期间保留在 `feat/ui-ux-redesign` 分支即可；
  - 后续合入 `main` 前，可三选一：① 仅保留 `.agents/skills/ui-ux-pro-max/`；② 将 `.agents/` 加入 `.gitignore`；③ 改版完成后直接移除 `.agents/`，不影响业务代码。

---

## 1. 网站现状深度 Review（现状判断）

### 总体诊断：两代视觉语言并存，品牌气质与前端实现割裂

通读前台页面与组件后，一个很清晰的结论是：**站点并不是整体粗糙，而是新旧两代视觉混在一起**：

- **较新的详情/交互页（基础不错）**：如 [tours/[id]/page.tsx](../frontend/app/tours/[id]/page.tsx)、[blog/[id]/page.tsx](../frontend/app/blog/[id]/page.tsx)、[TourRouteTimeline.tsx](../frontend/components/TourRouteTimeline.tsx)、[ReviewCards.tsx](../frontend/components/ReviewCards.tsx)，已经具备大圆角编辑风卡片、时间线叙事、图集弹窗等较成熟的设计意识。
- **较旧的壳层/首页/列表页（明显拖后腿）**：如 [globals.css](../frontend/app/globals.css)、[page.tsx](../frontend/app/page.tsx)、[Navbar.tsx](../frontend/components/Navbar.tsx)、[HeroCarousel.tsx](../frontend/components/HeroCarousel.tsx)、[tours/page.tsx](../frontend/app/tours/page.tsx)、[contact/page.tsx](../frontend/app/contact/page.tsx)，仍停留在偏冷色调的“蓝青科技/SaaS 渐变”模板期，与 *Janet's Tours* 温暖、人文、可信赖的私人导游定位存在明显错位。

### 问题清单（按优先级分级）

#### P0｜直接影响品牌信任感、可读性或核心转化

1. **Hero 首屏缺少文字对比度遮罩（Scrim），且首屏文字延迟显示**
   - 位置：[HeroCarousel.tsx:33-66](../frontend/components/HeroCarousel.tsx#L33-L66)
   - 问题：背景大图上方没有任何深色渐变遮罩（仅靠 `drop-shadow-lg`），一旦封面图偏亮（天空、建筑、日光街景），白色标题与副标题会直接低于 WCAG 4.5:1 对比度；同时 `h1` / `p` / CTA 包在 `Reveal` 中做 `opacity: 0` + `160ms/300ms` 延迟动画，拖慢首屏可读性（LCP）。
2. **色彩与视觉节奏失衡：全站冷蓝 SaaS 渐变 + 首页 4 个区块背景高度雷同**
   - 位置：[globals.css:3-48](../frontend/app/globals.css#L3-L48)、[page.tsx:135-256](../frontend/app/page.tsx#L135-L256)
   - 问题：`#1e4ed8` / `#0ea5e9` / `#f5f8ff` 视觉上偏企业工具/云服务，缺乏旅行与在地陪伴的温度；首页四个主要 Section 连续使用几乎一致的淡蓝纵向渐变，页面纵向浏览缺少“章节切换”的呼吸感与层次。
3. **首页转化闭环断裂 + 图标与文案语义错配**
   - 位置：[page.tsx:198-215](../frontend/app/page.tsx#L198-L215)、[page.tsx:266](../frontend/app/page.tsx#L266)
   - 问题：
     - 「Why Choose Me」三张卡片的硬编码 SVG 图标与文案不匹配：第 1 张 *Local Insider, Deeper Access* 配的是**时钟**图标；第 2 张 *Smart, Flexible Itineraries* 配的是**美元符号**图标；
     - 首页底部留有 `{/* Contact CTA */}` 占位注释但实际为空，用户看完路线、评价与社媒内容后没有收口的预约/咨询引导区。
4. **导航栏缺少当前页状态与移动端触控优化，且根 Layout 壳层未与 `/admin` 彻底解耦**
   - 位置：[Navbar.tsx:4-41](../frontend/components/Navbar.tsx#L4-L41)、[layout.tsx:28-34](../frontend/app/layout.tsx#L28-L34)、[admin/layout.tsx:27-35](../frontend/app/admin/layout.tsx#L27-L35)
   - 问题：
     - `Navbar` 没有 `usePathname` 高亮当前页，移动端折叠成一行 `0.8rem` 横向滚动小字（触控高度偏小），且缺少主行动按钮（如 `Book a Tour` / `Inquire`）；
     - 根 [layout.tsx](../frontend/app/layout.tsx) 对所有路由无条件渲染前台 `<Navbar />` 和 `<Footer />`，导致 `/admin/*` 后台与前台壳层耦合，建议通过 Next.js Route Groups（`(public)` 与 `admin`） cleanly 分离。

#### P1｜显著影响质感、一致性与无障碍体验

5. **排版系统薄弱 + 桌面端根字号缩放 Hack**
   - 位置：[globals.css:22-48](../frontend/app/globals.css#L22-L48)、[layout.tsx:16-28](../frontend/app/layout.tsx#L16-L28)
   - 问题：未用 `next/font/google` 做标题与正文配对，全站依赖系统回退字体；且在 `1024px–1535px` 强行把 `html { font-size }` 缩小到 `13.5px / 12.8px`，导致标准笔记本屏幕下所有 `rem` 间距、字号和触控区一起被压缩。
6. **容器宽度、按钮规范、微文案不统一**
   - 位置：[Navbar.tsx:15](../frontend/components/Navbar.tsx#L15)（`max-w-7xl` 1280px）、[page.tsx:121](../frontend/app/page.tsx#L121)（`1320px`）、[tours/page.tsx:25](../frontend/app/tours/page.tsx#L25)（`1400px`）、[tours/[id]/page.tsx:123](../frontend/app/tours/[id]/page.tsx#L123)（`1200px`）。
   - 问题：Hero 按钮是 `rounded-full bg-blue-600`，全局 `.btn-primary` 是 `rounded-[0.8rem]` 蓝青渐变；首页卡片按钮叫 `Know More →`，Tours 列表叫 `Details`，Hero 叫 `Explore`；Tours 卡片的 `booking_tag` 是较生硬的实心 `bg-blue-200` 胶囊。
7. **图片呈现与详情页移动端适配问题**
   - 位置：[page.tsx:149-158](../frontend/app/page.tsx#L149-L158)、[tours/page.tsx:35-44](../frontend/app/tours/page.tsx#L35-L44)、[blog/page.tsx:52-61](../frontend/app/blog/page.tsx#L52-L61)、[tours/[id]/page.tsx:105-124](../frontend/app/tours/[id]/page.tsx#L105-L124)
   - 问题：首页、Tours、Blog 列表封面均使用 `<div style={{ backgroundImage }}>`（无 `alt`、无法享受 `<Image>` 优化与规范比例裁切）；Tour 详情页在移动端用 `-mt-40` 叠加在 `min-h-[280px]` 封面上，卡片会遮挡超过一半的图片区域，且顶部价格区缺少直达预约按钮（用户必须滚到底部才看到 `BOOK NOW`）。
8. **表单与弹窗交互/无障碍短板**
   - 位置：[contact/page.tsx:71-83, 151-195](../frontend/app/contact/page.tsx#L71-L83)、[ReviewCards.tsx:59-123](../frontend/components/ReviewCards.tsx#L59-L123)
   - 问题：
     - 联系页在客户端 `useEffect` 拉取 `site_settings`，首帧会闪烁默认占位文案（`JanetTravels` / `Please configure...`）；4 个输入框均未绑定 `label htmlFor/id`；邮箱和 WhatsApp 不能一键点击发起联系或复制；
     - 评价卡片点击可打开详情弹窗，但卡片上没有“查看全文/含实拍图”的视觉提示；弹窗缺少 `Escape` 键关闭和 `role="dialog" aria-modal="true"`。

#### P2｜性能、代码整洁度与后台小细节

9. **整套 Font Awesome 6.7.2 CDN 仅服务于 4 个社交图标**
   - 位置：[layout.tsx:19-26](../frontend/app/layout.tsx#L19-L26)、[Footer.tsx:37-40](../frontend/components/Footer.tsx#L37-L40)、[SocialShowcase.tsx:165, 172](../frontend/components/SocialShowcase.tsx#L165)
   - 问题：全站其余图标已全部采用 `lucide-react`，仅 4 个社媒图标（TikTok / Instagram / YouTube / X）拉取了外部 `cdnjs` CSS 与字体文件；改成 4 个轻量化内联 SVG 即可彻底移除外部 CDN 依赖。
10. **默认兜底城市文案不统一**
    - [layout.tsx:7-8](../frontend/app/layout.tsx#L7-L8) 写广州（Guangzhou），[Footer.tsx:46](../frontend/components/Footer.tsx#L46) 写广州/重庆/成都，[about/page.tsx:15, 67](../frontend/app/about/page.tsx#L15) 和 [contact/page.tsx:26](../frontend/app/contact/page.tsx#L26) 兜底写重庆/成都，建议统一口径。
11. **后台 `/admin` 轻量打磨点**
    - [AdminSidebar.tsx:24-25](../frontend/components/admin/AdminSidebar.tsx#L24-L25)：`Reviews` 与 `Contacts` 共用了同一个 `MessageSquare` 图标；窄屏缩略侧栏只有图标没有 `aria-label` / `title` 提示。
    - [globals.css](../frontend/app/globals.css) 单文件 886 行混杂了前台样式、富文本阅读器样式、后台 Shell 与 Quill 编辑器样式，适合按关注点拆分。

---

## 2. 可选的视觉方向（结合 `ui-ux-pro-max` 检索与业务定位）

结合 `ui-ux-pro-max` 的配色库、字体配对库与 Next.js 规范，为 **Tour Janet** 整理出 **3 套差异明显、均适合旅行/私人导游站** 的视觉方向供你选择：

### 方向 1（推荐）：Warm Concierge Editorial · 温润私导杂志风
> 源自 `ui-ux-pro-max` 的 *Warm Terracotta + Cream* 色彩思路与 *Classic Elegant* 排版配对，最契合“在地人文 + 美食 + 私人向导”的品牌温度。

- **视觉关键词**：温润米纸底色、岭南砖红/陶土暖色、翠竹青点缀、衬线大标题、照片主角化、克制的纸面层次。
- **核心色板（语义 Token）**：
  - 页面底色 `--bg`：`#FAF7F2`（暖米白，交替区块用 `#F3EDE2`）
  - 卡片表面 `--surface`：`#FFFFFF`（边框 `#E7DFD3`）
  - 主文字 `--fg`：`#1C1917`（暖墨炭），次级文字 `--muted`：`#57534E`
  - 品牌主色/主 CTA `--brand`：`#9A3412`（赤陶暖棕 / 悬停 `#7C2D12`）
  - 辅助强调 `--accent`：`#0F766E`（岭南青绿，用于可预约标签、路线高亮、状态提示）
- **字体搭配（`next/font/google` 变量字体）**：
  - 标题 / Display：`Playfair Display`（优雅旅行杂志感）
  - 正文 / UI：`Inter`（清晰克制，长文阅读舒适）
- **适合你的理由**：彻底摆脱“AI 蓝渐变”模板感，与广州老城区、美食、夜景等真实旅行照片融合度最高，一眼就能看出是高端私人导游个人品牌。

---

### 方向 2（稳妥演进）：Modern Boutique Hospitality · 精品礼宾深海蓝风
> 源自 `ui-ux-pro-max` 的 *Hotel/Hospitality (Luxury Navy + Warm Gold)* 配色与 *Classic Elegant* 排版。

- **视觉关键词**：保留蓝色家族基因、去廉价霓虹青渐变、深海蓝 + 暖琥珀金、高信任感精品酒店礼宾气质。
- **核心色板（语义 Token）**：
  - 页面底色 `--bg`：`#F8FAFC`（干净冷白，交替区块用 `#F1F5F9`）
  - 卡片表面 `--surface`：`#FFFFFF`（边框 `#E2E8F0`）
  - 主文字 `--fg`：`#0F172A`，次级文字 `--muted`：`#475569`
  - 品牌主色 `--brand`：`#1E3A5F` 或 `#1E3A8A`（深海蓝，取代亮青蓝渐变）
  - 辅助强调 `--accent`：`#B45309` / `#A16207`（暖金/琥珀，用于评价星级、重点标签与精选提示）
- **字体搭配**：`Playfair Display`（标题） + `Inter`（正文）
- **适合你的理由**：品牌过渡最平滑，老访客不会觉得“换了个站”，而且与现有深蓝侧边栏的 `/admin` 后台天然一致，改造成本最低。

---

### 方向 3（极简摄影优先）：Gallery Minimalism · 极简画廊编辑风
> 源自 `ui-ux-pro-max` 的 *Minimalism & Swiss Style* 与 *Bold Editorial* 排版。

- **视觉关键词**：黑白中性画布、极少装饰阴影、1px 精细线条、超大留白、把所有色彩让位给实拍旅行摄影。
- **核心色板（语义 Token）**：
  - 页面底色 `--bg`：`#FAFAFA`（纯白/微灰交替 `#F4F4F5`）
  - 卡片表面 `--surface`：`#FFFFFF`（边框 `#E4E4E7`）
  - 主文字/主 CTA `--brand`：`#18181B`（近黑），次级文字 `--muted`：`#52525B`
  - 唯一点缀色 `--accent`：`#C2410C` 或 `#D97706`（仅用于评分、价格/预约关键提示）
- **字体搭配**：`Playfair Display`（或 `Cormorant`） + `Inter` + `JetBrains Mono`（日期/地点/时长等元信息标签）
- **适合你的理由**：直接把你已经做得很出彩的 [TourRouteTimeline.tsx](../frontend/components/TourRouteTimeline.tsx) 极简黑标语言放大到全站，设计寿命最长、最不容易过时；前提是你的路线与文章实拍图质量要足够好。

---

### 三个方向横向对比

| 维度 | 方向 1：温润私导杂志风（推荐） | 方向 2：精品礼宾深海蓝风 | 方向 3：极简画廊编辑风 |
| :--- | :--- | :--- | :--- |
| **品牌辨识度** | ★★★★★（最有旅行温度与记忆点） | ★★★★☆（稳重专业，偏商务礼宾） | ★★★★☆（高级克制，设计师审美） |
| **与旧站视觉跨度** | 中～大（脱胎换骨） | 小～中（平滑升级） | 中（延续详情页的极简趋势） |
| **对实拍图质量的依赖** | 中（暖底色对普通照片更宽容） | 中（百搭、容错高） | 高（照片好则极惊艳，照片一般会显素） |
| **与现有 `/admin` 协调度** | 前后台视觉分离（前台暖、后台冷工具） | 前后台自然统一 | 容易统一 |

---

## 3. 分阶段改造计划（先评审，拍板后再动代码）

整个改造拆为 **4 个可独立验证、随时可停可合并的阶段**，避免一次性大改把功能和样式搅乱：

### Phase 0｜方向定稿与 `MASTER.md` 规范落盘
- **产出**：在你选定视觉方向（1 / 2 / 3）及改造范围后，使用 `ui-ux-pro-max` 生成并人工校准 `design-system/tour-janet/MASTER.md`，锁定色板、字体、间距、圆角、容器宽度（建议全站统一 `max-w-7xl` = `1280px`）、按钮等级与禁用反模式。
- **验收**：你确认 `MASTER.md` 的设计原则后再进入编码。

### Phase 1｜设计底座与全局壳层重构（投入最小、收益最大）
- **改动范围**：
  1. [layout.tsx](../frontend/app/layout.tsx)：通过 `next/font/google` 接入变量字体；移除 Font Awesome CDN（改用 4 个内联社交 SVG 组件）；用 Route Groups 将前台 `(public)` 与 `/admin` 壳层彻底分离。
  2. [globals.css](../frontend/app/globals.css)：按新 Token 重写 `:root` 与 `@theme inline`；删除 `html { font-size: 13.5px/12.8px }` 缩放 hack；将 886 行 CSS 拆清「设计 Token / 前台基础 / 文章排版 / 后台专用」。
  3. [Navbar.tsx](../frontend/components/Navbar.tsx) 与 [Footer.tsx](../frontend/components/Footer.tsx)：补齐当前页高亮、移动端舒适触控区/抽屉导航、右上角预约入口；重构 Footer 视觉，去掉硬编码外部 Unsplash 蓝背景图。
- **验收**：全站基础字体、色板、头尾壳层统一，无外部 Font Awesome 请求，前后台路由互不干扰。

### Phase 2｜核心转化主链路重构（首页 + Tours 列表 + Tour 详情）
- **改动范围**：
  1. [HeroCarousel.tsx](../frontend/components/HeroCarousel.tsx)：加渐变 Scrim 确保文字 4.5:1+ 对比度；首屏文字直接渲染无阻塞延迟；CTA 与全局主按钮体系对齐。
  2. [page.tsx](../frontend/app/page.tsx)：重构 4 个 Section 的背景交替节奏；修复「Why Choose Me」3 个图标语义并改用 `lucide-react`；Tour 卡片升级为统一组件（`<Image>` + 时长/标签/价格清晰排布）；补齐底部 **Plan Your Private Tour** 预约转化收口区。
  3. [tours/page.tsx](../frontend/app/tours/page.tsx) 与 [tours/[id]/page.tsx](../frontend/app/tours/[id]/page.tsx)：统一卡片样式与微文案；优化详情页移动端封面叠加高度；在顶部价格卡增加直达预约 CTA；统一 `booking_tag` 与 `minimumNotice` 视觉层级。
- **验收**：首页到路线详情再到预约入口转化链路顺畅，桌面与手机端图文比例协调。

### Phase 3｜内容信任与咨询闭环（Blog + Reviews + About + Contact）
- **改动范围**：
  1. [blog/page.tsx](../frontend/app/blog/page.tsx) & [blog/[id]/page.tsx](../frontend/app/blog/[id]/page.tsx)：封面升级为 `<Image>`，与 Tour 卡片保持同一套编辑风卡片规范。
  2. [ReviewCards.tsx](../frontend/components/ReviewCards.tsx) & [SocialShowcase.tsx](../frontend/components/SocialShowcase.tsx)：评价卡片增加“含实拍/阅读全文”线索，弹窗补全 `Escape` 关闭与 `role="dialog"`；社媒墙空态更克制，视觉融入主色调。
  3. [about/page.tsx](../frontend/app/about/page.tsx) & [contact/page.tsx](../frontend/app/contact/page.tsx)：统一默认城市兜底文案；联系页改为服务端获取 `site_settings` 消除首屏占位闪烁；补全表单 `label htmlFor/id` 无障碍绑定；邮箱/WeChat/WhatsApp 增加一键点击或复制能力。
- **验收**：全前台页面无障碍、表单体验、视觉一致性全部对齐。

### Phase 4｜可选：`/admin` 后台轻量化打磨 & 全站多端回归验收
- **改动范围**：
  - 后台保持“清晰高效的深侧栏 + 浅内容区工具风格”，不做花哨改版，仅修正独立壳层、区分 `Reviews`/`Contacts` 图标、补齐移动端图标 `aria-label` 与表单焦点的统一 Token。
  - 在本地启动前后端，按 `375px / 768px / 1024px / 1440px` 做视觉与交互验收，并执行 `npm run lint`、`npm run build` 和既有测试确保零回归。

---

## 4. 下一步需要你确认的 3 个决策

1. **视觉方向选哪一个？**（方向 1 温润私导杂志风 / 方向 2 精品礼宾深海蓝 / 方向 3 极简画廊编辑风，或想先看其中 2 个方向的首页静态对比样板？）
2. **改造范围怎么定？** 建议**重点改前台展示站（Phase 1–3）**，`/admin` 后台只做 Phase 4 的轻量隔离与小修，不折腾业务表单逻辑。
3. **品牌城市口径以什么为准？** 站点标题/默认文案统一写 `Guangzhou`，还是涵盖 `Guangzhou, Chongqing & Chengdu`？
