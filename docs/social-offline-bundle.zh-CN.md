# 社媒内容离线数据包导出与导入指南（无代理生产环境方案）

适用于**生产服务器无代理、无法直连 Instagram / TikTok**的场景：先在能正常访问外网的环境完成抓取并打包为单个 `.zip` 离线数据包，再上传到线上后台一键导入覆盖，线上服务器无需任何外网代理。

---

## 一、离线数据包结构（`.zip`）

导出生成的压缩包（如 `tour-janet-social-all-20261212-120000.zip`）包含：

```text
tour-janet-social-all-YYYYMMDD-HHMMSS.zip
├── manifest.json          # 版本号、导出范围 scope、各平台主页链接/数量配置、全部卡片元数据（不含任何 Token/Secret）
└── assets/
    ├── instagram/         # Instagram 本地封面图
    └── tiktok/            # TikTok 本地封面图
```

- **安全性**：导出包只包含展示与配置所需的 `username`、`profile_url`、`post_limit` 及公开帖子数据，**绝不导出** `access_token` / `client_secret` 等敏感字段；导入时也严格校验路径遍历、文件扩展名与体积上限（单文件 20MB、总计 100MB）。

---

## 二、导入时的全量覆盖与清理机制

导入接口为 `POST /api/admin/social/import`（校验失败时**不会修改**任何现有文件或数据库记录）：

1. **按包内 `scope` 精确覆盖**：
   - `scope = "all"`：同时清空并替换 Instagram 与 TikTok 两个平台；
   - `scope = "instagram"` 或 `"tiktok"`：仅清空并替换对应平台，另一个平台的现有卡片和图片保持不变。
2. **零垃圾图片残留**：
   - 先在临时目录写入全部新图片，再完整删除 `uploads/social/{platform}/` 目录下的全部旧图片并原子替换，确保不残留历史废弃图片。
3. **数据库与链接自动同步**：
   - 完整覆盖 `configs` 表中的 `social_feed_cache`（清空旧卡片与旧同步报错，刷新 `last_sync_at`）；
   - 更新 `social_settings` 中的 `profile_url`、`username`、`post_limit`（保留服务器已有的密钥字段）；
   - 若包内对应平台的 `profile_url` 非空，自动同步更新 `site_settings` 中的 Footer 社媒链接（`social_instagram` / `social_tiktok`）。

---

## 三、两种导出方式

### 方式 1：后台界面直接导出（适合本地已运行项目）

1. 在可访问外网的本地环境中，打开 `/admin/settings` → **Social Integrations**；
2. 点击 `Sync All`（或单平台 Sync）抓取最新卡片和封面图；
3. 点击 **Export Bundle (.zip)** 下载完整 `.zip` 包；
4. 登录无代理的线上站点 `/admin/settings` → 点击 **Import & Overwrite (.zip)** 上传该文件，确认覆盖即可立即生效。

### 方式 2：独立命令行工具导出（无需启动前端与数据库）

在任意一台可访问外网的机器上进入 `backend/` 目录执行：

```bash
# 1. 直接在线抓取 TikTok + Instagram 并打包成 .zip（不依赖本地数据库）
go run ./cmd/social_export \
  --instagram "https://www.instagram.com/yourhandle/" \
  --tiktok "https://www.tiktok.com/@yourhandle" \
  --limit 12 \
  --out ./social-bundle-all.zip

# 2. 仅抓取单平台（scope 自动推断为 tiktok，导入时只覆盖 TikTok、不动 Instagram）
go run ./cmd/social_export \
  --tiktok "https://www.tiktok.com/@yourhandle" \
  --limit 12 \
  --out ./social-bundle-tiktok.zip

# 3. 如需指定 yt-dlp 路径
go run ./cmd/social_export \
  --tiktok "https://www.tiktok.com/@yourhandle" \
  --yt-dlp /usr/local/bin/yt-dlp \
  --out ./social-bundle-tiktok.zip

# 4. 也可以直接从本地已同步的数据库导出（需配置 config.yaml）
go run ./cmd/social_export \
  --from-db \
  --config configs/config.yaml \
  --scope all \
  --out ./social-bundle-from-db.zip
```

生成的 `.zip` 与后台按钮导出格式完全一致，直接在线上后台 `/admin/settings` 点击 **Import & Overwrite (.zip)** 上传即可。
