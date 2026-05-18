# 潮喂 (Chovy) — AI 多模态创作平台

基于 Cloudflare Workers AI 的零门槛 AI 图像 + 音频创作工具。  
输入中文想法，Gemma 优化表达，Flux 生成图像，MeloTTS 合成语音。

```
我Chovy，你们他喵了个咪，后端接AI模型给我接好的啊！A！A！O！
怎么给用户做服务的？？我chovy你们都干嘛呢，嘎了个哎呀，窝~ 干嘛呢，额吉！
```

## 技术栈

- **后端**: Hono + Cloudflare Workers (TypeScript)
- **前端**: 原生 HTML/CSS/JS + Tailwind CSS (CDN)
- **AI 模型**: Gemma-4-26b / GLM-4.7-Flash / Flux 系列 / Whisper / MeloTTS
- **存储**: Cloudflare R2（媒体文件）+ D1（SQLite 数据库）
- **认证**: JWT (HMAC-SHA256)
- **第三方供应商**: 支持 DeepSeek、Azure OpenAI 等外部 AI 服务

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 复制环境变量模板并填写
cp .env.example .env
# 编辑 .env，填写 ACCOUNT_ID / API_TOKEN / JWT_SECRET 等

# 3. 创建 D1 数据库
npx wrangler d1 create chovy-db
# 将输出的 database_id 填写到 wrangler.toml 的 [[d1_databases]] 中

# 4. 初始化数据库
pnpm db:init

# 5. 启动本地开发
pnpm dev
# 访问 http://localhost:8787
```

### 脚本说明

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 本地开发（wrangler dev） |
| `pnpm deploy` | 部署到 Cloudflare |
| `pnpm db:init` | 初始化 D1 数据库表 |
| `pnpm db:migrate` | 执行数据库迁移 |
| `pnpm typecheck` | TypeScript 类型检查 |

## 项目结构

```
src/                        # 后端源代码
├── index.ts                # Hono 应用入口 & 路由注册
├── config/
│   ├── models.ts           # Workers AI 模型配置（多模型切换）
│   └── providers.ts        # 第三方 AI 供应商解析（DeepSeek/Azure 等）
├── routes/
│   ├── agent.ts            # 创意体 — AI 对话 / prompt 优化 / 模型列表
│   ├── image.ts            # 图像创作 — 生成 / 列表 / 下载
│   ├── audio.ts            # 音频工坊 — TTS / STT / 列表 / 下载
│   ├── auth.ts             # 认证 — 注册 / 登录（JWT）
│   └── user.ts             # 用户 — 信息 / 用量 / 素材管理
├── middleware/
│   ├── auth.ts             # JWT 认证中间件
│   ├── error-handler.ts    # 全局错误处理
│   └── rate-limit.ts       # 用量限制（TODO）
├── services/               # 业务逻辑层（预留，当前逻辑在 routes 中）
├── types/
│   ├── api.ts              # API 请求/响应类型
│   └── env.ts              # Cloudflare Workers 环境绑定类型
├── utils/
│   └── auth.ts             # JWT 创建/验证 + 密码哈希工具
└── db/
    └── schema.sql          # D1 数据库建表语句

public/                     # 前端静态资源
├── index.html              # 首页（Hero + 核心功能 + CTA）
├── studio.html             # 创作工作台（创意体 / 图像 / 音频 / 内容套件）
├── library.html            # 素材库（图像 + 音频管理）
├── login.html              # 登录 / 注册
├── favicon.svg
├── css/                    # 样式（空目录，使用 Tailwind CDN）
└── js/
    ├── api.js              # API 请求封装（ApiClient）
    ├── auth.js             # 导航栏认证状态管理
    ├── studio.js           # 工作台页面逻辑
    └── library.js          # 素材库页面逻辑
```

## 环境变量

复制 `.env.example` 为 `.env` 并填写：

| 变量 | 说明 | 必填 |
|------|------|------|
| `JWT_SECRET` | JWT 签名密钥（生产环境用 `wrangler secret`） | 是 |
| `ACCOUNT_ID` | Cloudflare Account ID | 是 |
| `API_TOKEN` | Cloudflare API Token（权限：Workers AI - Edit） | 是 |
| `APP_URL` | 应用访问地址 | 否 |
| `ALLOWED_ORIGINS` | CORS 允许的域名 | 否 |

### 第三方 AI 供应商（可选）

支持通过环境变量接入外部 AI 服务，格式如下：

```env
PROVIDER_DEEPSEEK_API_KEY=sk-xxx
PROVIDER_DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
PROVIDER_DEEPSEEK_NAME=DeepSeek
PROVIDER_DEEPSEEK_MODELS=["DeepSeek-Chat","DeepSeek-Coder"]

PROVIDER_AZURE_API_KEY=xxx
PROVIDER_AZURE_BASE_URL=https://your-resource.openai.azure.com/openai/deployments/gpt-4
PROVIDER_AZURE_NAME=Azure
PROVIDER_AZURE_MODELS=["GPT-4","MiniMax-M2.5","GPT-3.5-Turbo"]
```

可通过 `GET /api/agent/models` 查看已配置的供应商和模型列表。

## API 路由

### 创意体

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/agent/chat` | AI 对话（支持模型切换） |
| POST | `/api/agent/optimize-prompt` | 优化图像 prompt |
| POST | `/api/agent/analyze-audio` | 分析音频需求 |
| GET | `/api/agent/models` | 获取可用模型列表（含第三方供应商） |

### 图像创作

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/image/generate` | 生成图像（支持尺寸/风格/模型选择） |
| GET | `/api/image/list` | 图像列表（分页） |
| GET | `/api/image/:id/download` | 下载图像 |

### 音频工坊

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/audio/tts` | 文字转语音（支持多音色/语速/模型） |
| POST | `/api/audio/stt` | 语音转文字（支持多模型） |
| GET | `/api/audio/list` | 音频列表（分页，可按类型筛选） |
| GET | `/api/audio/:id/download` | 下载音频 |
| POST | `/api/audio/polish` | 口播稿润色（P1 规划） |

### 认证 & 用户

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册（返回 JWT + 用户信息） |
| POST | `/api/auth/login` | 登录（返回 JWT + 用户信息） |
| GET | `/api/user/me` | 当前用户信息 |
| GET | `/api/user/usage` | 今日用量统计 |
| GET | `/api/user/assets` | 我的素材（图像+音频合并，支持筛选/分页） |
| DELETE | `/api/user/assets/:id` | 删除素材 |
| GET | `/api/health` | 健康检查 |

## 可用 AI 模型

### 文本模型（创意体）

| 别名 | 全限定名 | 说明 |
|------|----------|------|
| `gemma4-26b` | `@cf/google/gemma-4-26b-a4b-it` | 默认，性价比高 |
| `glm4.7-flash` | `@cf/zai-org/glm-4.7-flash` | 输入量大时优选 |

### 图像模型

| 别名 | 全限定名 |
|------|----------|
| `flux1-schnell` | `@cf/black-forest-labs/flux-1-schnell` |
| `flux2-klein` | `@cf/black-forest-labs/flux-2-klein-4b` |
| `flux2-dev` | `@cf/black-forest-labs/flux-2-dev` |
| `phoenix-1.0` | `@cf/leonardo/phoenix-1.0` |
| `lucid-origin` | `@cf/leonardo/lucid-origin` |

### 音频模型

| 类型 | 别名 | 全限定名 |
|------|------|----------|
| TTS | `melotts` | `@cf/myshell-ai/melotts` |
| TTS | `smart-turnv2` | `@cf/pipecat-ai/smart-turn-v2` |
| TTS | `aura-1` | `@cf/deepgram/aura-1` |
| TTS | `aura2-en` | `@cf/deepgram/aura-2-en` |
| STT | `whisper-largev3` | `@cf/openai/whisper-large-v3-turbo` |
| STT | `whisper` | `@cf/openai/whisper` |

## 数据库

使用 Cloudflare D1（SQLite），共 4 张表：

- **users** — 用户（id, email, password, nickname, plan）
- **images** — 图像记录（prompt, style, size, r2_key, status）
- **audios** — 音频记录（type, text, voice, speed, r2_key, status）
- **daily_usage** — 每日用量（neurons, images, tts_min, stt_min）

## 设计

UI 风格为玻璃拟态（Glassmorphism），主色 `#6366F1`（Indigo），使用 Archivo + Space Grotesk 字体。  

## 许可证

MIT
