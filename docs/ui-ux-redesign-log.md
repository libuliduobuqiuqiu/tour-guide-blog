# Tour Janet 前端 UI/UX 改造过程日志

> 分支：`feat/ui-ux-redesign`  
> 当前选定视觉方向：**方案 4 — Fresh Coastal Travel（现代活力旅行风）**  
> 设计规范文档：[MASTER.md](../design-system/tour-janet/MASTER.md)  
> 现状评审文档：[ui-ux-review-and-redesign-plan.md](./ui-ux-review-and-redesign-plan.md)  
> 默认城市兜底口径：**Guangzhou**

---

## Phase 0：规范定稿（已完成）
- 在独立分支 `feat/ui-ux-redesign` 项目级安装 `ui-ux-pro-max` skill（`.agents/skills/`，总计 4.6 MB）。
- 完成 `frontend/` 全量代码审查，输出 [ui-ux-review-and-redesign-plan.md](./ui-ux-review-and-redesign-plan.md)。
- 确认方向 1（暖米白 `#FAF7F2` / `#F3EDE2` + 赤陶暖棕 `#9A3412` + 岭南青绿 `#0F766E` + `Playfair Display` & `Inter`）与广州兜底口径。
- 固化设计规范单一事实来源 [MASTER.md](../design-system/tour-janet/MASTER.md)。

---

## Phase 1：设计底座与全局壳层重构（已完成）
- **新增** [SocialIcons.tsx](../frontend/components/SocialIcons.tsx)：用轻量内联 SVG 替换 Instagram / TikTok / YouTube / X / Xiaohongshu 图标。
- **新增** [PublicShell.tsx](../frontend/components/PublicShell.tsx)：基于 `usePathname()` 在 `/admin/*` 自动隐藏前台 `Navbar` 与 `Footer`，避免前后台壳层混杂，且不移动既有页面路由文件。
- **更新** [layout.tsx](../frontend/app/layout.tsx)：通过 `next/font/google` 接入构建期自托管变量字体 `Playfair Display` + `Inter`；彻底移除外部 Font Awesome 6.7.2 CDN；更新站点默认 metadata 为 Guangzhou。
- **更新** [globals.css](../frontend/app/globals.css)：重建 Warm Concierge Editorial 语义 Token；移除 `1024–1535px` 根字号缩放 hack（保持标准 `16px`）；重构 `.glass-nav`、`.btn-primary`、`.btn-secondary`、`.elevated-card`；补充公共表单控件 `.field-input` 边框与焦点态；统一 `.article-content` / `.article-frame` 暖石色排版，同时完整保留 `.admin-*` 后台样式。
- **更新** [Navbar.tsx](../frontend/components/Navbar.tsx)：新增当前页激活态（`usePathname` + `aria-current="page"`）、移动端可展开抽屉导航（触控区 ≥ 44px）、品牌 wordmark 与右上角 `Plan a Tour` CTA。
- **更新** [Footer.tsx](../frontend/components/Footer.tsx)：改为温润深炭编辑风页脚（`#161412` + 暖陶/青绿微光），去除硬编码 Unsplash 蓝背景图，新增快捷导航列，切换内联社交 SVG 并统一广州兜底文案。

---

## Phase 2：核心转化主链路重构（已完成）
- **更新** [HeroCarousel.tsx](../frontend/components/HeroCarousel.tsx)：新增深暖色渐变遮罩（Scrim）保障亮图下文字 WCAG 对比度；移除首屏 `Reveal` 延迟动画提升首屏可读性；增加 `Guangzhou · Private Guided Experiences` 眉标与 `Explore Tours` / `Plan a Custom Trip` 双 CTA。
- **更新** [page.tsx](../frontend/app/page.tsx)：全站容器统一为 `max-w-7xl`；建立 `#FAF7F2` / `#F3EDE2` 交替视觉节奏；修复「Why Travel With Janet」3 张卡片图标语义错配（改用 `lucide-react` 的 `Compass`、`Route`、`HeartHandshake`）；Featured Tours 卡片升级为 `next/image` + 时长/地点/标签信息；补齐此前留空的首页底部深色预约转化收口区。
- **更新** [tours/page.tsx](../frontend/app/tours/page.tsx)：卡片封面改用 `next/image`，统一 `booking_tag` 与 `Explore Tour` 按钮文案，补充地点/时长元信息。
- **更新** [tours/[id]/page.tsx](../frontend/app/tours/[id]/page.tsx)：修复移动端封面叠加高度过深问题（`-mt-14 sm:-mt-24 md:-mt-32`）；在顶部价格卡增加直达 `Book Tour` 按钮；统一信息面板与底部预约横幅为暖色编辑风。
- **更新** [TourAvailabilityButton.tsx](../frontend/components/TourAvailabilityButton.tsx) 与 [TourRouteTimeline.tsx](../frontend/components/TourRouteTimeline.tsx)：日历按钮与弹窗切换为温润青绿 + 暖石边框并补齐按钮 `aria-label`；路线时间线节点与标线切换为赤陶暖棕与暖石色。

---

## Phase 3：内容信任与咨询闭环（已完成）
- **更新** [blog/page.tsx](../frontend/app/blog/page.tsx)、[blog/[id]/page.tsx](../frontend/app/blog/[id]/page.tsx)、[ContentShell.tsx](../frontend/components/ContentShell.tsx)：封面升级为 `next/image`，统一标签/作者卡/目录卡暖色编辑风与文章排版。
- **更新** [SocialShowcase.tsx](../frontend/components/SocialShowcase.tsx)：移除最后两处 `fa-brands` Font Awesome 引用，改用 `SocialIcon` 内联 SVG；社媒墙卡片与空态融入暖白纸面风格。
- **更新** [ReviewCards.tsx](../frontend/components/ReviewCards.tsx)、[ReviewsPageClient.tsx](../frontend/components/ReviewsPageClient.tsx)、[ReviewSubmissionModal.tsx](../frontend/components/ReviewSubmissionModal.tsx)：卡片增加 `Read full story →` 与实拍照片数提示；弹窗与灯箱补齐 `Escape` 键关闭与 `role="dialog" aria-modal="true"`；表单补全 `.field-input` 边框与 `label htmlFor/id` 绑定。
- **更新** [about/page.tsx](../frontend/app/about/page.tsx)：升级人像卡片与故事排版，兜底城市统一为 Guangzhou，底部增加直达 `/tours` 与 `/contact` 入口。
- **新增** [ContactFormClient.tsx](../frontend/components/ContactFormClient.tsx) & **重构** [contact/page.tsx](../frontend/app/contact/page.tsx)：改为服务端直出 `site_settings` 彻底消除客户端默认文案闪屏；兜底地点统一为 `Guangzhou, China`；补齐全部 4 个输入框的 `label htmlFor/id` 绑定与 `.field-input` 样式；新增 `mailto:` 邮箱直连与 WeChat ID 一键复制。

---

## Phase 4：`/admin` 轻量打磨与全量验收（已完成）
- **更新** [AdminSidebar.tsx](../frontend/components/admin/AdminSidebar.tsx)：`Reviews` 切换为 `Star` 图标以区分 `Contacts`（`MessageSquare`）；补充窄屏侧栏 `title`/`aria-label`/`aria-current`；底部新增 `View Site` 一键返回前台入口。
- **更新** [admin/settings/page.tsx](../frontend/app/admin/settings/page.tsx)：默认设置与 placeholder 兜底文案统一为 Guangzhou。

### 自动化验证结果
| 检查项 | 命令 | 结果 |
| :--- | :--- | :--- |
| TypeScript 类型校验 | `cd frontend && npx tsc --noEmit` | **PASS（0 errors）** |
| ESLint 静态检查 | `cd frontend && npm run lint` | **PASS（0 errors，仅原有 `<img>` 提醒）** |
| Next.js 生产构建 | `cd frontend && npm run build` | **PASS（Compiled successfully in 3.2s，自托管字体正常打包）** |
| 残留依赖与文案扫描 | 搜索 `font-awesome|fa-brands` 与 `Chongqing|Chengdu` | **0 matches** |

---

## 现场排查修复记录（2026-12-06）
- **问题现象**：用户在本地开发服务器检查首页时，发现 `Featured Tours`、`Why Choose Me`、社媒区块等出现空白不显示。
- **根因定位**：
  1. [Reveal.tsx](../frontend/components/Reveal.tsx) 与 [globals.css](../frontend/app/globals.css) 在 SSR 阶段将 `.reveal` 默认设为 `opacity: 0`，强依赖客户端水合 + `IntersectionObserver(threshold: 0.2, rootMargin: -12%)` 才能显现；
  2. Next.js 16 开发模式默认未在 [next.config.js](../frontend/next.config.js) 中配置 `allowedDevOrigins`，通过 `127.0.0.1:3000` 访问时客户端水合被拦截，导致首页 14 个 `<Reveal>` 区块全部卡死在 `opacity: 0`。
- **修复内容**：
  - [globals.css](../frontend/app/globals.css) 与 [Reveal.tsx](../frontend/components/Reveal.tsx)：改为渐进增强——`.reveal` 默认 `opacity: 1`（永不因水合失败或高元素导致空白），仅在客户端挂载后对视口下方元素加 `data-reveal="hidden"` 并以 `threshold: 0.01`、`rootMargin: 60px` 触发淡入。
  - [next.config.js](../frontend/next.config.js)：新增 `allowedDevOrigins: ['127.0.0.1', 'localhost']`。
- **复测结果**：在真实无头 Chrome 中分别访问 `http://127.0.0.1:3000/`、`http://localhost:3000/`、`/blog`、`/blog/1`、`/blog/2`、`/blog/4`，首页 14 个区块全部 `opacity: 1`（`stillHiddenCount: 0`），博客列表与详情页图文全部正常显示。

---

## 视觉方向迭代记录：切换至方案 4（Fresh Coastal Travel）（2026-12-06）
- **调整原因**：用户预览方向 1（暖米底 + 赤陶棕 + `Playfair Display` 衬线）后反馈整体偏复古/显老，经内嵌静态样板对比（方向 2 / 方向 3 / 方向 4）后选定**方案 4：Fresh Coastal Travel（现代活力旅行风）**。
- **核心主题变更**（保留既有业务逻辑与全部功能/无障碍修复）：
  - **字体**：[layout.tsx](../frontend/app/layout.tsx) 由 `Playfair Display` 切换为 `Plus Jakarta Sans` + `Inter` 现代无衬线组合（构建期自托管）。
  - **色板**：[globals.css](../frontend/app/globals.css) 与全站前台页面/组件切换为纯白 `#FFFFFF` + 雾青交替 `#F2F8F7` + 清透湖青 `#0D9488` + 活力暖橙 CTA `#EA580C` + 深海青炭底部 `#0F2424`。
  - **开发态跨源修复**：[next.config.js](../frontend/next.config.js) 通过 `os.networkInterfaces()` 自动放行本机全部 IPv4 地址（含 WSL IP `172.24.173.222`），彻底解决非 `localhost` 访问下客户端按钮点击失效问题。
- **文档同步**：已更新 [MASTER.md](../design-system/tour-janet/MASTER.md) 为方案 4 规范。

---

## 阶段四：后台管理页面（`/admin/*`）视觉与动效统一（Fresh Coastal Travel）
- **后台全局样式与动效（`frontend/app/globals.css`、`frontend/app/admin/layout.tsx`）**：
  - 将 `.admin-shell`、`.admin-panel`、`.admin-kpi-card`、`.admin-sidebar`、`.admin-sidebar-link*`、`.admin-modal-overlay`、`.admin-modal-card` 与 `.admin-quill*` 全部从旧冷蓝/深蓝体系切换为前台一致的 **Fresh Coastal Travel** 配色令牌（雾海绿画布 `#F2F8F7`、深海岸墨绿侧边栏 `#0B1B1B -> #122D2D`、主品牌青绿 `#0D9488`/`#0F766E`、柔和描边 `#E2ECEB`/`#C6D8D6`、聚焦青绿光环与 `Plus Jakarta Sans` 标题字体）；
  - 在 `AdminLayout` 中为路由切换增加统一的轻量入场动画 `.admin-page-enter`（并补充 `@media (prefers-reduced-motion: reduce)` 兼容），保持与前台弹窗/页面平滑过渡一致；加载态同步升级为海岸风状态胶囊。
- **后台通用组件统一（`frontend/components/admin/*`）**：
  - `AdminSidebar.tsx`：品牌图标统一为前台同款 `Compass` 青绿徽标，标题使用 `font-display`；
  - `AdminModal.tsx`、`ImageUpload.tsx`、`ImageCropInline.tsx`、`Editor.tsx`、`TourAvailabilityEditor.tsx`：统一边框色 `#E2ECEB`、次按钮圆角胶囊样式、排期日历开放日期青绿高亮（与前台 `TourAvailabilityButton` 一致）及富文本全屏蒙层与图片选框色。
- **后台业务页面统一（`frontend/app/admin/*`）**：
  - `login/page.tsx`：统一为海岸雾绿渐变背景 + `TourJanet Admin` 品牌徽标 + `.field-input` 输入框样式；
  - `page.tsx`（Dashboard）、`tours/page.tsx`、`blog/page.tsx`、`carousels/page.tsx`、`reviews/page.tsx`、`contacts/page.tsx`、`settings/page.tsx`：移除所有残留的旧冷蓝/彩虹色标题与徽章，统一为 `font-display` 标题、青绿主徽标与状态胶囊、活力橙主按钮（`.btn-primary`）与柔和卡片悬停反馈。
- **校验结果**：
  - `frontend/app/admin/`、`frontend/components/admin/` 与 `frontend/app/globals.css` 残留旧蓝样式检索为 0；
  - `npx tsc --noEmit`、`npm run lint`（0 error）、`npm run build` 全部通过。

---

## 后续待办（需人工确认）
1. Skill 归属已按确认迁移至全局目录（`~/.gemini/config/skills/`，并软链至 T3 Code Antigravity 配置），项目目录已移除 `.agents/`、不随业务代码提交；
2. 确认无误后可将 `feat/ui-ux-redesign` 合并至 `main`（注意本地 `Makefile` 改动未包含在本次提交内）。
