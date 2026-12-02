'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { GameCard } from '@/components/games/GameCard';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { fetchPlatformTop } from '@/lib/scores';
import { getActiveGames } from '@/games/registry';
import { Trophy, ArrowRight, Gamepad2, ShieldCheck } from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();
  const games = getActiveGames();
  const [platformTop, setPlatformTop] = useState<Awaited<ReturnType<typeof fetchPlatformTop>>>([]);
  const [loadingTop, setLoadingTop] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchPlatformTop(10)
      .then((rows) => {
        if (!cancelled) setPlatformTop(rows);
      })
      .catch((err: unknown) => console.error('Failed to load platform top:', err))
      .finally(() => {
        if (!cancelled) setLoadingTop(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-16">
      {/* Hero */}
      <section className="py-8 text-center sm:py-16">
        <div className="mb-6 inline-flex items-center justify-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
          <Gamepad2 className="h-4 w-4" />
          <span>GameHub — 線上遊戲平台</span>
        </div>
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
          挑戰經典遊戲，
          <span className="text-primary">登上排行榜</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          三款經典遊戲等你來戰：2048 合併挑戰、貪吃蛇極速生存、記憶翻牌腦力測試。
          註冊帳號即可保存分數，與全站玩家一較高下。
        </p>
        {!user && (
          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href="/register">
              <Button size="lg" className="gap-2">
                <Gamepad2 className="h-4 w-4" />
                免費註冊開始玩
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline">
                已有帳號？登入
              </Button>
            </Link>
          </div>
        )}
      </section>

      {/* Games */}
      <section>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">可玩遊戲</h2>
          {user && (
            <Link href="/dashboard" className="text-sm text-primary hover:underline">
              查看我的遊戲紀錄 →
            </Link>
          )}
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      </section>

      {/* Platform leaderboard */}
      <section>
        <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold">
          <Trophy className="h-6 w-6 text-amber-500" />
          各遊戲最高分
        </h2>
        <Card>
          <CardContent className="pt-6">
            {loadingTop ? (
              <div className="flex h-48 items-center justify-center">
                <Spinner size="lg" />
              </div>
            ) : platformTop.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Trophy className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p>還沒有任何分數紀錄</p>
                <p className="mt-1 text-sm">快去玩一局成為第一名！</p>
              </div>
            ) : (
              <div className="space-y-1">
                {platformTop.map((entry) => (
                  <Link
                    key={`${entry.gameId}-${entry.userId}`}
                    href={`/games/${entry.gameId}/leaderboard`}
                    className="group flex items-center gap-4 rounded-lg p-3 transition-colors hover:bg-muted/50"
                  >
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                        entry.rank === 1
                          ? 'bg-amber-100 text-amber-600'
                          : entry.rank === 2
                            ? 'bg-gray-100 text-gray-600'
                            : entry.rank === 3
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {entry.rank}
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="text-2xl" role="img" aria-hidden>
                        {entry.gameIcon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium transition-colors group-hover:text-primary">
                          {entry.gameName}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">
                          {entry.username} · {entry.bestScore.toLocaleString()} 分
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground opacity-0 transition-all group-hover:translate-x-1 group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Features */}
      <section className="border-t pt-12">
        <h2 className="mb-8 text-center text-2xl font-bold">平台特色</h2>
        <div className="grid gap-6 md:grid-cols-3">
          <FeatureCard
            icon={Gamepad2}
            title="三款經典遊戲"
            description="2048、貪吃蛇、記憶翻牌，涵蓋益智、即時、記憶三大類型，展示同一套外掛式遊戲架構。"
          />
          <FeatureCard
            icon={Trophy}
            title="即時排行榜"
            description="每款遊戲獨立排行榜，分數由資料庫触发器自動維護，並可查看完整歷史紀錄。"
          />
          <FeatureCard
            icon={ShieldCheck}
            title="安全的會員系統"
            description="Supabase Auth 驗證，Postgres Row Level Security 確保玩家只能寫入自己的分數。"
          />
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Card className="p-6 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <h3 className="mb-2 font-bold">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </Card>
  );
}
