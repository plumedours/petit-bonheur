export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          singleton: boolean
          storage_block_bytes: number
          storage_critical_bytes: number
          storage_warning_bytes: number
        }
        ComputedFields: never
        Insert: {
          singleton?: boolean
          storage_block_bytes?: number
          storage_critical_bytes?: number
          storage_warning_bytes?: number
        }
        Update: {
          singleton?: boolean
          storage_block_bytes?: number
          storage_critical_bytes?: number
          storage_warning_bytes?: number
        }
        Relationships: []
      }
      jar_invitations: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          jar_id: string
          max_uses: number
          revoked_at: string | null
          token_hash: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          jar_id: string
          max_uses: number
          revoked_at?: string | null
          token_hash: string
          use_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          jar_id?: string
          max_uses?: number
          revoked_at?: string | null
          token_hash?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "jar_invitations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jar_invitations_jar_id_fkey"
            columns: ["jar_id"]
            isOneToOne: false
            referencedRelation: "jars"
            referencedColumns: ["id"]
          },
        ]
      }
      jar_members: {
        Row: {
          id: string
          jar_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          jar_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          jar_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jar_members_jar_id_fkey"
            columns: ["jar_id"]
            isOneToOne: false
            referencedRelation: "jars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jar_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      jar_stats: {
        Row: {
          jar_id: string
          member_count: number
          memory_count: number
          photo_count: number
          recent_colors: string[]
          storage_bytes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          jar_id: string
          member_count?: number
          memory_count?: number
          photo_count?: number
          recent_colors?: string[]
          storage_bytes?: number
          updated_at?: string
        }
        Update: {
          jar_id?: string
          member_count?: number
          memory_count?: number
          photo_count?: number
          recent_colors?: string[]
          storage_bytes?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jar_stats_jar_id_fkey"
            columns: ["jar_id"]
            isOneToOne: true
            referencedRelation: "jars"
            referencedColumns: ["id"]
          },
        ]
      }
      jars: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string
          id: string
          name: string
          opened_at: string | null
          opening_at: string
          owner_id: string
          start_at: string
          theme: string
          timezone: string
          updated_at: string
          effective_status: string | null
        }
        ComputedFields: "effective_status"
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string
          id?: string
          name: string
          opened_at?: string | null
          opening_at: string
          owner_id: string
          start_at: string
          theme?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string
          id?: string
          name?: string
          opened_at?: string | null
          opening_at?: string
          owner_id?: string
          start_at?: string
          theme?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jars_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memories: {
        Row: {
          author_id: string | null
          content: string
          created_at: string
          id: string
          jar_id: string
          memory_date: string
          paper_color: string
          sealed_at: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content?: string
          created_at?: string
          id: string
          jar_id: string
          memory_date: string
          paper_color?: string
          sealed_at?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string
          id?: string
          jar_id?: string
          memory_date?: string
          paper_color?: string
          sealed_at?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memories_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_jar_id_fkey"
            columns: ["jar_id"]
            isOneToOne: false
            referencedRelation: "jars"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_attachments: {
        Row: {
          created_at: string
          height: number
          id: string
          memory_id: string
          mime_type: string
          size_bytes: number
          sort_order: number
          storage_path: string
          width: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          height: number
          id: string
          memory_id: string
          mime_type: string
          size_bytes: number
          sort_order: number
          storage_path: string
          width: number
        }
        Update: {
          created_at?: string
          height?: number
          id?: string
          memory_id?: string
          mime_type?: string
          size_bytes?: number
          sort_order?: number
          storage_path?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "memory_attachments_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_reads: {
        Row: {
          memory_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          memory_id: string
          read_at?: string
          user_id?: string
        }
        Update: {
          memory_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_reads_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          deposits_enabled: boolean
          last_weekly_on: string | null
          opening_enabled: boolean
          timezone: string
          updated_at: string
          user_id: string
          weekly_day: number
          weekly_enabled: boolean
          weekly_hour: number
        }
        ComputedFields: never
        Insert: {
          deposits_enabled?: boolean
          last_weekly_on?: string | null
          opening_enabled?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
          weekly_day?: number
          weekly_enabled?: boolean
          weekly_hour?: number
        }
        Update: {
          deposits_enabled?: boolean
          last_weekly_on?: string | null
          opening_enabled?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
          weekly_day?: number
          weekly_enabled?: boolean
          weekly_hour?: number
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          can_create_jars: boolean
          created_at: string
          display_name: string
          id: string
          preferred_language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          can_create_jars?: boolean
          created_at?: string
          display_name: string
          id: string
          preferred_language?: string
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          can_create_jars?: boolean
          created_at?: string
          display_name?: string
          id?: string
          preferred_language?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_cleanup: {
        Row: {
          created_at: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_cleanup_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string }
      begin_memory: {
        Args: {
          p_attachments?: Json
          p_content?: string
          p_id: string
          p_jar: string
          p_memory_date?: string
          p_paper_color?: string
        }
        Returns: Json
      }
      claim_notifications: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth: string
          endpoint: string
          jar_id: string
          jar_name: string
          kind: string
          notification_id: string
          p256dh: string
          subscription_id: string
        }[]
      }
      create_invitation: {
        Args: { p_jar: string; p_max_uses?: number; p_valid_hours?: number }
        Returns: {
          expires_at: string
          invitation_id: string
          token: string
        }[]
      }
      create_jar: {
        Args: {
          p_description?: string
          p_id: string
          p_name: string
          p_opening_at: string
          p_start_at: string
          p_theme?: string
          p_timezone?: string
        }
        Returns: string
      }
      delete_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_jar: { Args: { p_jar: string }; Returns: undefined }
      delete_memory: { Args: { p_id: string }; Returns: undefined }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      effective_status: {
        Args: {
          j: Omit<
            Database["public"]["Tables"]["jars"]["Row"],
            Database["public"]["Tables"]["jars"]["ComputedFields"]
          >
        }
        Returns: string
      }
      finalize_memory: { Args: { p_id: string }; Returns: string }
      finish_notifications: {
        Args: { p_dead_subscriptions: string[]; p_sent: string[] }
        Returns: undefined
      }
      finish_storage_cleanup: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      my_deposits: {
        Args: { p_jar: string }
        Returns: {
          created_at: string
          id: string
          memory_date: string
          photo_count: number
          state: string
        }[]
      }
      open_jar: { Args: { p_jar: string }; Returns: string }
      prepare_account_deletion: {
        Args: { p_erase_memories: boolean }
        Returns: undefined
      }
      preview_invitation: {
        Args: { p_token: string }
        Returns: {
          invited_by: string
          jar_name: string
          opening_at: string
        }[]
      }
      push_config_get: { Args: Record<PropertyKey, never>; Returns: Json }
      push_config_init: {
        Args: {
          p_private_jwk: Json
          p_project_url: string
          p_public_key: string
        }
        Returns: Json
      }
      remove_member: {
        Args: { p_jar: string; p_user: string }
        Returns: undefined
      }
      revoke_invitation: { Args: { p_invitation: string }; Returns: undefined }
      save_notification_preferences: {
        Args: {
          p_deposits_enabled: boolean
          p_opening_enabled: boolean
          p_timezone: string
          p_weekly_day: number
          p_weekly_enabled: boolean
          p_weekly_hour: number
        }
        Returns: undefined
      }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      server_time: { Args: Record<PropertyKey, never>; Returns: string }
      set_jar_archived: {
        Args: { p_archived: boolean; p_jar: string }
        Returns: undefined
      }
      start_storage_cleanup: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      storage_usage: {
        Args: Record<PropertyKey, never>
        Returns: {
          block_bytes: number
          critical_bytes: number
          photo_count: number
          used_bytes: number
          warning_bytes: number
        }[]
      }
      subscriptions_of: {
        Args: { p_user: string }
        Returns: {
          auth: string
          endpoint: string
          p256dh: string
          subscription_id: string
        }[]
      }
      update_jar: {
        Args: {
          p_description: string
          p_jar: string
          p_name: string
          p_opening_at: string
          p_start_at: string
          p_theme: string
          p_timezone: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
