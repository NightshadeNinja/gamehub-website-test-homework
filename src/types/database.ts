/**
 * Hand-written Database types mirroring `supabase/migrations/0001_init.sql`.
 * Run `supabase gen types typescript --local` (or via linked project) to regenerate.
 */

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          avatar_url: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          username: string;
          avatar_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          avatar_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      games: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          icon: string | null;
          category: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          description?: string | null;
          icon?: string | null;
          category?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          icon?: string | null;
          category?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      game_sessions: {
        Row: {
          id: string;
          user_id: string;
          game_id: string;
          score: number;
          duration_sec: number | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          game_id: string;
          score: number;
          duration_sec?: number | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          game_id?: string;
          score?: number;
          duration_sec?: number | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          { foreignKeyName: 'game_sessions_user_id_fkey'; columns: ['user_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'game_sessions_game_id_fkey'; columns: ['game_id']; isOneToOne: false; referencedRelation: 'games'; referencedColumns: ['id'] }
        ];
      };
      game_best_scores: {
        Row: {
          user_id: string;
          game_id: string;
          best_score: number;
          plays: number;
          last_played_at: string;
        };
        Insert: {
          user_id: string;
          game_id: string;
          best_score: number;
          plays?: number;
          last_played_at?: string;
        };
        Update: {
          user_id?: string;
          game_id?: string;
          best_score?: number;
          plays?: number;
          last_played_at?: string;
        };
        Relationships: [
          { foreignKeyName: 'game_best_scores_user_id_fkey'; columns: ['user_id']; isOneToOne: false; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'game_best_scores_game_id_fkey'; columns: ['game_id']; isOneToOne: false; referencedRelation: 'games'; referencedColumns: ['id'] }
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      handle_new_user: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
      update_best_score: {
        Args: Record<PropertyKey, never>;
        Returns: unknown;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Game = Database['public']['Tables']['games']['Row'];
export type GameSession = Database['public']['Tables']['game_sessions']['Row'];
export type GameBestScore = Database['public']['Tables']['game_best_scores']['Row'];
