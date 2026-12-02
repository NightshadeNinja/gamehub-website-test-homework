# GameHub — 可擴充線上遊戲平台

> Next.js 15 + Supabase + Tailwind 4
> 三款內建遊戲：2048、貪吃蛇、記憶翻牌

---

## 專案概覽

GameHub 是一個 **可擴充的線上遊戲平台**，具備：

- **會員系統**：Supabase Auth（Email + 密碼），註冊 / 登入 / 登出
- **遊戲紀錄**：每局自動寫入 Supabase `game_sessions`，Row Level Security 保護
- **排行榜**：各遊戲獨立 Top 20，從 `game_best_scores` 讀取（資料庫觸發器自動維護）
- **極簡擴充**：新增一個遊戲只需「建資料夾 + 寫一個 React 元件 + 註冊一列 + DB 插一筆」

---

## 技術棧

| 層 | 選擇 | 版本 / 備註 |
|---|---|---|
| 框架 | Next.js 15 (App Router) + TypeScript | `create-next-app@latest` 預設最新 |
| 樣式 | Tailwind CSS 4 | `@tailwindcss/postcss` 新架構（CSS-first） |
| 後端 | Supabase (Auth + Postgres + RLS) | `@supabase/ssr` + `@supabase/supabase-js` |
| 狀態 | React Context + hooks | 不引入 Redux/Zustand |
| 測試 | Vitest + React Testing Library | 純函式邏輯單元測試 |
| 部署 | Vercel | Git import 自動偵測 |

---

## 架構圖

```
┌─────────────────────────────────────────────────────────────────┐
│                        Next.js 15 App Router                    │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │  (auth)     │  │  games/[id]  │  │  dashboard            │  │
│  │  login      │  │  page.tsx    │  │  page.tsx             │  │
│  │  register   │  │  leaderboard │  │  我的紀錄             │  │
│  └──────┬──────┘  └──────┬───────┘  └───────────┬───────────┘  │
│         │                │                     │              │
│         ▼                ▼                     ▼              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                   GameAdapter Registry                   │   │
│  │  G2048  ·  GSnake  ·  GMemoryMatch  ·  (your game here) │   │
│  └─────────────────────────────────────────────────────────┘   │
│         │                │                     │              │
│         ▼                ▼                     ▼              │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │  useGame2048│  │ useGameSnake │  │ useGameMemoryMatch    │  │
│  │  logic.ts   │  │  logic.ts    │  │  logic.ts             │  │
│  └─────────────┘  └──────────────┘  └───────────────────────┘   │
│         │                │                     │              │
│         ▼                ▼                     ▼              │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                     GameShell                            │   │
│  │  - 注入 user / onScore                                   │   │
│  │  - 處理分數提交 (submitScore → Supabase)                 │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                 │
│                              ▼                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    @supabase/ssr                         │   │
│  │  createBrowserClient (Client Components)                 │   │
│  │  createServerClient (Server Components / API Routes)     │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                 │
│                              ▼                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                     Supabase Postgres                    │   │
│  │  profiles · games · game_sessions · game_best_scores    │   │
│  │  RLS Policies · Triggers (update_best_score)            │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 資料庫 Schema

```sql
-- 0. Extension
create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- 1. profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
create policy "profiles_select_all" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- 2. games
create table public.games (
  id text primary key,
  name text not null,
  description text,
  icon text,
  category text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.games enable row level security;
create policy "games_select_authenticated" on public.games for select to authenticated using (is_active);

insert into public.games (id, name, description, icon, category) values
  ('2048', '2048', '滑動合併數字，挑戰 2048', '🔢', 'puzzle'),
  ('snake', '貪吃蛇', '經典貪吃蛇，吃蘋果變長', '🐍', 'arcade'),
  ('memory-match', '記憶翻牌', '翻開配對，測試記憶力', '🧠', 'card')
on conflict (id) do nothing;

-- 3. game_sessions
create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  score bigint not null,
  duration_sec integer,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index idx_sessions_game_score on public.game_sessions (game_id, score desc);
create index idx_sessions_user on public.game_sessions (user_id, created_at desc);

alter table public.game_sessions enable row level security;
create policy "sessions_insert_own" on public.game_sessions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "sessions_select_all" on public.game_sessions
  for select to authenticated using (true);

-- 4. game_best_scores
create table public.game_best_scores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id text not null references public.games(id) on delete cascade,
  best_score bigint not null,
  plays integer not null default 1,
  last_played_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

alter table public.game_best_scores enable row level security;
create policy "best_insert_own" on public.game_best_scores
  for insert to authenticated with check (auth.uid() = user_id);
create policy "best_update_own" on public.game_best_scores
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "best_select_all" on public.game_best_scores
  for select to authenticated using (true);

-- 5. Trigger
create or replace function public.update_best_score()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.game_best_scores (user_id, game_id, best_score, plays, last_played_at)
  values (new.user_id, new.game_id, new.score, 1, new.created_at)
  on conflict (user_id, game_id) do update set
    best_score = greatest(public.game_best_scores.best_score, new.score),
    plays = public.game_best_scores.plays + 1,
    last_played_at = new.created_at;
  return new;
end $$;

create trigger trigger_update_best_score
  after insert on public.game_sessions
  for each row execute procedure public.update_best_score();
```

---

## 專案結構

```
ai/
├── package.json
├── next.config.ts
├── tsconfig.json
├── postcss.config.mjs
├── vitest.config.ts
├── vercel.json
├── .env.example
├── .env.local                  # 不 commit
├── .gitignore
├── README.md
│
├── supabase/
│   └── migrations/
│       └── 0001_init.sql       # 上述全部 SQL
│
└── src/
    ├── app/
    │   ├── layout.tsx          # 根 layout、AuthProvider、Navbar、Footer
    │   ├── page.tsx            # 首頁：遊戲卡片 + 平台 Top 排行榜
    │   ├── globals.css         # Tailwind 4 @theme tokens
    │   ├── (auth)/
    │   │   ├── layout.tsx
    │   │   ├── login/page.tsx
    │   │   └── register/page.tsx
    │   ├── dashboard/
    │   │   └── page.tsx        # 我的玩過遊戲、歷史分數
    │   ├── games/
    │   │   ├── [gameId]/
    │   │   │   ├── page.tsx    # 動態遊戲頁，查 registry 渲染
    │   │   │   └── leaderboard/page.tsx
    │   └── api/
    │       └── scores/
    │           └── [gameId]/route.ts   # 備援端點：server 端驗證 + 寫入
    │
    ├── components/
    │   ├── auth/
    │   │   ├── AuthProvider.tsx    # Supabase session 管理（createBrowserClient）
    │   │   ├── Login.tsx
    │   │   ├── Register.tsx
    │   │   └── AuthGate.tsx        # 未登入 → redirect /login
    │   ├── games/
    │   │   ├── GameCard.tsx
    │   │   ├── GameShell.tsx       # 包裝 GameAdapter，注入 onScore -> submitScore
    │   │   └── Leaderboard.tsx
    │   ├── layout/
    │   │   ├── Navbar.tsx
    │   │   └── Footer.tsx
    │   └── ui/                     # Button, Card, Modal, Spinner...
    │
    ├── games/
    │   ├── types.ts                # ★ GameAdapter 介面（擴充契約）
    │   ├── registry.ts             # ★ 註冊表（新增遊戲在此加一列）
    │   ├── 2048/
    │   │   ├── index.tsx           # 遊戲元件
    │   │   ├── logic.ts            # ★ 純函式：move/merge/gameOver（可單元測試）
    │   │   ├── useGame2048.ts      # hook：state + 鍵盤/觸控事件
    │   │   └── __tests__/logic.test.ts
    │   ├── snake/
    │   │   ├── index.tsx
    │   │   ├── logic.ts            # 純函式：step/turn/collision
    │   │   ├── useGameSnake.ts     # requestAnimationFrame 固定 timestep
    │   │   └── __tests__/logic.test.ts
    │   └── memory-match/
    │       ├── index.tsx
    │       ├── logic.ts            # 純函式：shuffle/flip/checkMatch
    │       ├── useGameMemoryMatch.ts
    │       └── __tests__/logic.test.ts
    │
    ├── lib/
    │   ├── supabase/
    │   │   ├── client.ts           # createBrowserClient（用於 client components）
    │   │   ├── server.ts           # createServerClient（用於 Server Components / API Routes）
    │   │   └── middleware.ts       # Next.js middleware：session refresh
    │   ├── auth.ts                 # signUp, signIn, signOut 包裝
    │   ├── scores.ts               # submitScore、fetchLeaderboard、fetchMyHistory
    │   └── utils.ts                # cn, formatDate...
    │
    └── types/
        └── database.ts             # 手寫的 Database 介面
```

---

## 本地開發

```bash
# 1. 安裝依賴
npm i

# 2. Supabase 專案建立
#    - supabase.com 新專案 → 複製 Project URL & anon public key
#    - SQL Editor 執行 supabase/migrations/0001_init.sql
#    - 本地開發建議關閉 Email 確認：
#      Dashboard → Authentication → Email → 取消勾選 "Confirm email"

# 3. 環境變數
cp .env.example .env.local
# 填入：
# NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

# 4. 本地開發
npm run dev
# 開 http://localhost:3000
```

> **注意**：`NEXT_PUBLIC_*` 會內建到前端 bundle，**不可放 secret**（service role key 絕對不要加前綴）。

---

## 部署到 Vercel

1. 將專案推到 GitHub / GitLab / Bitbucket
2. Vercel Dashboard → Add New → Import Git Repository
3. Framework Preset: Next.js（自動偵測）
4. Environment Variables 加入：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Deploy
6. 部署完成後，在 Vercel 專案 Settings → Domains 可綁自訂網域

---

## 新增遊戲指引（核心：擴充性）

### 3 步驟

1. **建資料夾 + 寫元件**  
   在 `src/games/<id>/` 建立：
   - `index.tsx` — 預設匯出 `GameAdapter` 物件
   - `logic.ts` — 純函式（可單元測試）
   - `useGame<Name>.ts` — hook：狀態 + 輸入處理（鍵盤/滑鼠/觸控）

2. **元件簽名**  
   ```tsx
   // src/games/<id>/index.tsx
   import type { GameAdapter, GameProps, GameResult } from '../types';

   export function MyGame({ user, onScore }: GameProps) {
     // ... 遊戲邏輯
     // 結束時呼叫：
     onScore({ score: 123, durationSec: 45, metadata: { extra: 'data' } });
   }

   export const MyGameAdapter: GameAdapter = {
     id: '<id>',           // 必須與 DB games.id 一致
     name: '遊戲名稱',
     description: '描述',
     icon: '🎮',
     category: 'puzzle',   // puzzle / arcade / card / ...
     Component: MyGame,
     validate: (result) => { /* 選填：API route 會呼叫 */ },
   };

   export default MyGameAdapter;
   ```

3. **註冊**  
   編輯 `src/games/registry.ts`：
   ```ts
   import GMyGame from './my-game';
   export const GAMES: GameAdapter[] = [G2048, GSnake, GMemoryMatch, GMyGame];
   ```

4. **同步 DB**  
   ```sql
   insert into public.games (id, name, description, icon, category)
   values ('my-game', '遊戲名稱', '描述', '🎮', 'puzzle');
   ```

### 範例骨架：井字遊戲

```tsx
// src/games/tictactoe/logic.ts
export type Cell = 'X' | 'O' | null;
export type Board = Cell[][];

export function emptyBoard(): Board { ... }
export function checkWin(board: Board): 'X' | 'O' | 'draw' | null { ... }
export function makeMove(board: Board, row: number, col: number, player: Cell): Board { ... }

// src/games/tictactoe/useGameTicTacToe.ts
export function useGameTicTacToe({ onGameOver }) {
  // useReducer + 鍵盤/滑鼠/觸控
  // onGameOver({ score, durationSec, metadata })
}

// src/games/tictactoe/index.tsx
import type { GameAdapter } from '../types';
export const TicTacToe: GameAdapter = {
  id: 'tictactoe',
  name: '井字遊戲',
  description: '人機對戰',
  icon: '⭕',
  category: 'puzzle',
  Component: TicTacToeGame,
  validate: (r) => ({ ok: true }),
};
export default TicTacToe;
```

---

## 測試方式

### 1. 單元測試
```bash
npm test            # vitest run
npm run test:watch  # watch mode
npm run test:ui     # UI 模式
```
> Windows 下若專案路徑含特殊字元（例如 `C:\Users\Leo&Mark\ai` 的 `&`），`.bin` batch 檔可能解析錯誤。
> 可改用 `node` 直接呼叫：
> ```powershell
> node node_modules\vitest\vitest.mjs run
> node node_modules\typescript\lib\tsc.js --noEmit
> node node_modules\eslint\bin\eslint.js .
> ```
> Vercel 從乾淨路徑部署，不受影響。

覆蓋範圍：
- `src/games/2048/__tests__/logic.test.ts` — move/merge/canMove/hasWon
- `src/games/snake/__tests__/logic.test.ts` — step/turn/collision/foodSpawn/tickMs
- `src/games/memory-match/__tests__/logic.test.ts` — shuffle/flip/checkMatch/isComplete

### 2. 手動測試清單（本地 / Vercel Preview）

| # | 操作 | 預期結果 |
|---|---|---|
| 1 | 開首頁 `/` | 顯示 3 張遊戲卡片、平台 Top 10 |
| 2 | 點 2048 "Play"（未登入） | 導向 `/login?next=/games/2048` |
| 3 | 註冊新帳號 | 寫入 `profiles`，重導向首頁 |
| 4 | 登入後玩 2048 | 鍵盤/滑動移動、分數即時更新 |
| 5 | 遊戲結束 → "存分數" | 寫入 `game_sessions` + `game_best_scores` |
| 6 | 開 `/games/2048/leaderboard` | 顯示 Top 20（含自己） |
| 7 | 開 `/dashboard` | 顯示玩過遊戲、最近 20 局 |
| 8 | 登出 → 換帳號登入 | 排行榜顯示新帳號分數（RLS 隔離） |
| 9 | 玩 Snake / Memory Match | 三款遊戲皆可存分、上榜 |

### 3. 整合測試（Vercel Preview 環境）
```bash
# 檢查 RLS：用 A 的 token 查 B 的 sessions
curl -H "Authorization: Bearer <A_access_token>" \
  "https://<project>.supabase.co/rest/v1/game_sessions?user_id=eq.<B_user_id>"
# 預期回傳 []
```

### 4. TypeScript / Lint 檢查
```bash
npm run lint      # next lint
npm run typecheck # tsc --noEmit
```

---

## 故障除錯

| 症狀 | 檢查 / 修正 |
|---|---|
| "Invalid API key" | 檢查 `.env.local` / Vercel Env Vars 是否正確填入 |
| "Row Level Security policy violation" | 確認 RLS policy、用戶是否登入、`auth.uid()` 是否匹配 `user_id` |
| Hydration mismatch | 遊戲元件用 `dynamic(() => import(...), { ssr: false })` 或 `suppressHydrationWarning` |
| Middleware 迴圈 / 無限 redirect | 檢查 `matcher` 排除靜態資源（`_next/static`, `favicon.ico`, 圖片等） |
| Email 確認阻擋本地開發 | Supabase Dashboard → Authentication → Email → **關閉 "Confirm email"** |
| 部署後分數不上榜 | 確認 Vercel Env Vars 已設定、RLS policy 正確、trigger 存在 |

---

## 驗收清單

- [ ] `npm run dev` 跑起來，首頁顯示 3 張遊戲卡片
- [ ] 註冊 + 登入 + 登出正常（本地關閉 email confirm）
- [ ] 玩 2048 / Snake / Memory Match 到結束，分數寫入 Supabase
- [ ] 排行榜顯示自己的分數（Top 20）
- [ ] `npm test` 全綠（3 遊戲各有 logic test）
- [ ] `npm run lint` / `npm run typecheck` 通過
- [ ] README 中每個指引（部署、加新遊戲、測試）都可直接照做
- [ ] Vercel 部署成功，Preview URL 走完手動測試清單

---

## License

MIT