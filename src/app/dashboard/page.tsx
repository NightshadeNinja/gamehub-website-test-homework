'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Gamepad2, Trophy, Clock, TrendingUp, ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/auth/AuthProvider';
import { formatRelativeTime } from '@/lib/utils';
import { getActiveGames } from '@/games/registry';

interface GameHistoryEntry {
  id: string;
  game_id: string;
  score: number;
  duration_sec: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  game_name: string;
  game_icon: string;
}

interface UserStats {
  totalGames: number;
  totalScore: number;
  bestRank: number | null;
  favoriteGame: string | null;
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [stats, setStats] = useState<UserStats>({
    totalGames: 0,
    totalScore: 0,
    bestRank: null,
    favoriteGame: null,
  });
  const [loading, setLoading] = useState(true);
  const [games] = useState(getActiveGames());

  const fetchData = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const supabase = createClient();

      // Fetch recent game sessions
      const { data: sessions, error: sessionsError } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (sessionsError) throw sessionsError;

      // Enrich with game info
      const enriched = (sessions || []).map((session) => {
        const game = games.find(g => g.id === session.game_id);
        return {
          ...session,
          game_name: game?.name || session.game_id,
          game_icon: game?.icon || '🎮',
        };
      });
      setHistory(enriched);

      // Calculate stats
      const totalGames = enriched.length;
      const totalScore = enriched.reduce((sum, s) => sum + s.score, 0);

      // Find favorite game (most played)
      const gameCounts = new Map<string, number>();
      enriched.forEach(s => gameCounts.set(s.game_id, (gameCounts.get(s.game_id) || 0) + 1));
      let favoriteGame: string | null = null;
      let maxCount = 0;
      gameCounts.forEach((count, gameId) => {
        if (count > maxCount) {
          maxCount = count;
          favoriteGame = gameId;
        }
      });

      // Get best rank across all games
      const { data: bestScores } = await supabase
        .from('game_best_scores')
        .select('game_id, best_score')
        .eq('user_id', user.id);

      let bestRank: number | null = null;
      if (bestScores && bestScores.length > 0) {
        for (const bs of bestScores) {
          const { data: rankData } = await supabase
            .from('game_best_scores')
            .select('user_id')
            .eq('game_id', bs.game_id)
            .gt('best_score', bs.best_score);
          const rank = (rankData?.length || 0) + 1;
          if (bestRank === null || rank < bestRank) {
            bestRank = rank;
          }
        }
      }

      setStats({ totalGames, totalScore, bestRank, favoriteGame });
    } catch (err) {
      console.error('Failed to fetch dashboard data:', JSON.stringify(err, Object.getOwnPropertyNames(err)));
    } finally {
      setLoading(false);
    }
  }, [user, games]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchData();
    }
  }, [user, authLoading, fetchData]);

  if (authLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="text-center py-16">
        <Gamepad2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
        <h2 className="text-2xl font-bold mb-2">請先登入</h2>
        <p className="text-muted-foreground mb-6">登入後即可查看您的遊戲紀錄與統計</p>
        <div className="flex justify-center gap-4">
          <Link href="/login?next=/dashboard">
            <Button>登入</Button>
          </Link>
          <Link href="/register?next=/dashboard">
            <Button variant="outline">註冊</Button>
          </Link>
        </div>
      </div>
    );
  }

  const favoriteGameInfo = stats.favoriteGame
    ? games.find(g => g.id === stats.favoriteGame)
    : null;

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">歡迎回來，{user.user_metadata?.username || user.email?.split('@')[0] || '玩家'}</h1>
          <p className="text-muted-foreground mt-1">您的遊戲紀錄與統計概覽</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Gamepad2}
          label="總遊玩場次"
          value={stats.totalGames.toLocaleString()}
          iconBg="bg-blue-100 text-blue-600"
        />
        <StatCard
          icon={Trophy}
          label="累積總分"
          value={stats.totalScore.toLocaleString()}
          iconBg="bg-amber-100 text-amber-600"
        />
        <StatCard
          icon={TrendingUp}
          label="最佳排名"
          value={stats.bestRank ? `#${stats.bestRank}` : '—'}
          iconBg="bg-green-100 text-green-600"
        />
        <StatCard
          icon={Clock}
          label="最愛遊戲"
          value={favoriteGameInfo?.name || '—'}
          iconBg="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Game History */}
      <div className="flex items-center justify-between">
        <CardHeader className="p-0">
          <CardTitle className="text-xl">最近遊戲紀錄</CardTitle>
        </CardHeader>
        <Link href="/games" className="text-sm text-primary hover:underline">
          瀏覽所有遊戲 <ArrowRight className="inline h-4 w-4" />
        </Link>
      </div>

      <Card>
        <CardContent className="pt-0">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Spinner size="lg" />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12">
              <Gamepad2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
              <h3 className="font-medium mb-1">還沒有遊戲紀錄</h3>
              <p className="text-sm text-muted-foreground mb-4">去玩一局遊戲，紀錄就會出現在這裡了！</p>
              <Link href="/">
                <Button>前往遊戲大廳</Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-sm font-medium text-muted-foreground">
                    <th className="pb-3 pr-4">遊戲</th>
                    <th className="pb-3 pr-4 text-right">分數</th>
                    <th className="pb-3 pr-4 text-right">時長</th>
                    <th className="pb-3 pr-4">時間</th>
                    <th className="pb-3">詳細資料</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {history.map((session) => (
                    <tr key={session.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl" role="img" aria-label={session.game_icon}>
                            {session.game_icon}
                          </span>
                          <span className="font-medium">{session.game_name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-bold">
                        {session.score.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 text-right text-sm text-muted-foreground">
                        {session.duration_sec
                          ? `${Math.floor(session.duration_sec / 60)}:${String(session.duration_sec % 60).padStart(2, '0')}`
                          : '—'}
                      </td>
                      <td className="py-3 pr-4 text-sm text-muted-foreground">
                        {formatRelativeTime(session.created_at)}
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/games/${session.game_id}/leaderboard`}
                          className="text-sm text-primary hover:underline"
                        >
                          查看排行榜
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Play */}
      <div>
        <h2 className="text-2xl font-bold mb-4">快速開始遊戲</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <Link key={game.id} href={`/games/${game.id}`}>
              <Card className="group hover:shadow-lg hover:border-primary/50 transition-all cursor-pointer">
                <CardContent className="flex flex-col items-center justify-center gap-4 p-8 text-center">
                  <span className="text-6xl" role="img" aria-label={game.icon}>{game.icon}</span>
                  <div>
                    <h3 className="font-bold text-lg group-hover:text-primary transition-colors">{game.name}</h3>
                    <p className="text-sm text-muted-foreground">{game.description}</p>
                  </div>
                  <span className="text-sm font-medium text-primary group-hover:underline">開始遊戲 →</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, iconBg }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; iconBg: string }) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <div className={cn('flex h-12 w-12 items-center justify-center rounded-lg', iconBg)}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}