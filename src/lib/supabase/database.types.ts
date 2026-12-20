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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          value: string
          updated_at: string
        }
        Insert: {
          key: string
          value: string
          updated_at?: string
        }
        Update: {
          key?: string
          value?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_content_log: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          record_id: string | null
          summary: string | null
          table_name: string
        }
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          record_id?: string | null
          summary?: string | null
          table_name: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          record_id?: string | null
          summary?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_content_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_content_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_ratings: {
        Row: {
          business_id: string
          comment: string | null
          created_at: string
          id: string
          stars: number
          updated_at: string
          user_id: string
        }
        Insert: {
          business_id: string
          comment?: string | null
          created_at?: string
          id?: string
          stars: number
          updated_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          stars?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_ratings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_tools: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          title: string
          tool_type: string
          url: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          title: string
          tool_type?: string
          url: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          title?: string
          tool_type?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_tools_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_tools_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          curator_verified: boolean
          description: string | null
          email: string | null
          id: string
          location: string | null
          logo_url: string | null
          name: string
          phone: string | null
          region: string | null
          state: string | null
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          description?: string | null
          email?: string | null
          id?: string
          location?: string | null
          logo_url?: string | null
          name: string
          phone?: string | null
          region?: string | null
          state?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          description?: string | null
          email?: string | null
          id?: string
          location?: string | null
          logo_url?: string | null
          name?: string
          phone?: string | null
          region?: string | null
          state?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coin_transactions: {
        Row: {
          amount: number
          balance_after: number
          course_id: string | null
          created_at: string
          id: string
          prep_attempt_id: string | null
          reason: string
          user_id: string
        }
        Insert: {
          amount: number
          balance_after: number
          course_id?: string | null
          created_at?: string
          id?: string
          prep_attempt_id?: string | null
          reason: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          course_id?: string | null
          created_at?: string
          id?: string
          prep_attempt_id?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_transactions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_transactions_prep_attempt_id_fkey"
            columns: ["prep_attempt_id"]
            isOneToOne: false
            referencedRelation: "prep_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          user_a_id: string
          user_b_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          user_a_id: string
          user_b_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_a_id?: string
          user_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_user_a_id_fkey"
            columns: ["user_a_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_user_a_id_fkey"
            columns: ["user_a_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_user_b_id_fkey"
            columns: ["user_b_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_user_b_id_fkey"
            columns: ["user_b_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_progress: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string
          is_unlocked: boolean
          last_opened_at: string | null
          progress_percent: number | null
          unlocked_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string
          is_unlocked?: boolean
          last_opened_at?: string | null
          progress_percent?: number | null
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string
          is_unlocked?: boolean
          last_opened_at?: string | null
          progress_percent?: number | null
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          author: string | null
          category: string
          created_at: string
          estimated_minutes: number | null
          external_url: string | null
          flowable_content: string | null
          id: string
          ingested_at: string | null
          is_coin_gated: boolean
          is_published: boolean
          license: string | null
          pdf_url: string | null
          reader_mode: string
          source: string
          source_ref: string | null
          source_url: string | null
          summary: string | null
          title: string
          unlock_cost: number
          updated_at: string
        }
        Insert: {
          author?: string | null
          category?: string
          created_at?: string
          estimated_minutes?: number | null
          external_url?: string | null
          flowable_content?: string | null
          id?: string
          ingested_at?: string | null
          is_coin_gated?: boolean
          is_published?: boolean
          license?: string | null
          pdf_url?: string | null
          reader_mode?: string
          source: string
          source_ref?: string | null
          source_url?: string | null
          summary?: string | null
          title: string
          unlock_cost?: number
          updated_at?: string
        }
        Update: {
          author?: string | null
          category?: string
          created_at?: string
          estimated_minutes?: number | null
          external_url?: string | null
          flowable_content?: string | null
          id?: string
          ingested_at?: string | null
          is_coin_gated?: boolean
          is_published?: boolean
          license?: string | null
          pdf_url?: string | null
          reader_mode?: string
          source?: string
          source_ref?: string | null
          source_url?: string | null
          summary?: string | null
          title?: string
          unlock_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      cv_documents: {
        Row: {
          created_at: string
          doc_type: string
          error_message: string | null
          extracted_data: Json | null
          id: string
          status: string
          storage_path: string
          user_id: string
        }
        Insert: {
          created_at?: string
          doc_type?: string
          error_message?: string | null
          extracted_data?: Json | null
          id?: string
          status?: string
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          error_message?: string | null
          extracted_data?: Json | null
          id?: string
          status?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_profiles: {
        Row: {
          certifications: Json
          created_at: string
          education: Json
          experience: Json
          generated_at: string | null
          generated_content: string | null
          id: string
          photo_storage_path: string | null
          skills: string[]
          summary: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          certifications?: Json
          created_at?: string
          education?: Json
          experience?: Json
          generated_at?: string | null
          generated_content?: string | null
          id?: string
          photo_storage_path?: string | null
          skills?: string[]
          summary?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          certifications?: Json
          created_at?: string
          education?: Json
          experience?: Json
          generated_at?: string | null
          generated_content?: string | null
          id?: string
          photo_storage_path?: string | null
          skills?: string[]
          summary?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_tailorings: {
        Row: {
          content: string
          created_at: string
          id: string
          match_score: number | null
          opportunity_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          match_score?: number | null
          opportunity_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          match_score?: number | null
          opportunity_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cv_tailorings_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_tailorings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cv_tailorings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      device_push_tokens: {
        Row: {
          created_at: string
          fcm_token: string
          id: string
          last_seen_at: string
          platform: string
          user_id: string
        }
        Insert: {
          created_at?: string
          fcm_token: string
          id?: string
          last_seen_at?: string
          platform?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fcm_token?: string
          id?: string
          last_seen_at?: string
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      dismissed_opportunities: {
        Row: {
          dismissed_at: string
          opportunity_id: string
          user_id: string
        }
        Insert: {
          dismissed_at?: string
          opportunity_id: string
          user_id: string
        }
        Update: {
          dismissed_at?: string
          opportunity_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dismissed_opportunities_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dismissed_opportunities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dismissed_opportunities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_opportunity_clicks: {
        Row: {
          created_at: string
          featured_id: string
          id: string
          source: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          featured_id: string
          id?: string
          source?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          featured_id?: string
          id?: string
          source?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "featured_opportunity_clicks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_opportunity_clicks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      featured_opportunity_status: {
        Row: {
          created_at: string
          featured_id: string
          status: Database["public"]["Enums"]["application_status"]
          status_updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          featured_id: string
          status?: Database["public"]["Enums"]["application_status"]
          status_updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          featured_id?: string
          status?: Database["public"]["Enums"]["application_status"]
          status_updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "featured_opportunity_status_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "featured_opportunity_status_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_hub_visits: {
        Row: {
          first_visited_at: string
          user_id: string
        }
        Insert: {
          first_visited_at?: string
          user_id: string
        }
        Update: {
          first_visited_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "growth_hub_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "growth_hub_visits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          reaction: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          reaction: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "idea_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_comments: {
        Row: {
          body: string
          created_at: string
          dislikes_count: number
          id: string
          idea_id: string
          likes_count: number
          parent_comment_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          dislikes_count?: number
          id?: string
          idea_id: string
          likes_count?: number
          parent_comment_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          dislikes_count?: number
          id?: string
          idea_id?: string
          likes_count?: number
          parent_comment_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_comments_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "idea_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_library: {
        Row: {
          capital_required: Database["public"]["Enums"]["impact_level"] | null
          category: string
          competitors: string[]
          confidence:
            | Database["public"]["Enums"]["idea_confidence_level"]
            | null
          confidence_rationale: string | null
          created_at: string
          created_by: string | null
          curator_verified: boolean
          description: string
          difficulty: number | null
          funding_options: string[]
          id: string
          is_novel_flag: boolean
          market_competition: Database["public"]["Enums"]["impact_level"] | null
          mvp_features: string[]
          platform_integration_note: string | null
          related_courses: string[]
          resources: string[]
          revenue_potential: Database["public"]["Enums"]["impact_level"] | null
          suitable_for: Database["public"]["Enums"]["skill_level"] | null
          summary: string | null
          tags: string[]
          tech_stack: string[]
          time_to_mvp: string | null
          title: string
          updated_at: string
          validation_checklist: string[]
          validation_risk: Database["public"]["Enums"]["impact_level"] | null
        }
        Insert: {
          capital_required?: Database["public"]["Enums"]["impact_level"] | null
          category: string
          competitors?: string[]
          confidence?:
            | Database["public"]["Enums"]["idea_confidence_level"]
            | null
          confidence_rationale?: string | null
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          description: string
          difficulty?: number | null
          funding_options?: string[]
          id?: string
          is_novel_flag?: boolean
          market_competition?:
            | Database["public"]["Enums"]["impact_level"]
            | null
          mvp_features?: string[]
          platform_integration_note?: string | null
          related_courses?: string[]
          resources?: string[]
          revenue_potential?: Database["public"]["Enums"]["impact_level"] | null
          suitable_for?: Database["public"]["Enums"]["skill_level"] | null
          summary?: string | null
          tags?: string[]
          tech_stack?: string[]
          time_to_mvp?: string | null
          title: string
          updated_at?: string
          validation_checklist?: string[]
          validation_risk?: Database["public"]["Enums"]["impact_level"] | null
        }
        Update: {
          capital_required?: Database["public"]["Enums"]["impact_level"] | null
          category?: string
          competitors?: string[]
          confidence?:
            | Database["public"]["Enums"]["idea_confidence_level"]
            | null
          confidence_rationale?: string | null
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          description?: string
          difficulty?: number | null
          funding_options?: string[]
          id?: string
          is_novel_flag?: boolean
          market_competition?:
            | Database["public"]["Enums"]["impact_level"]
            | null
          mvp_features?: string[]
          platform_integration_note?: string | null
          related_courses?: string[]
          resources?: string[]
          revenue_potential?: Database["public"]["Enums"]["impact_level"] | null
          suitable_for?: Database["public"]["Enums"]["skill_level"] | null
          summary?: string | null
          tags?: string[]
          tech_stack?: string[]
          time_to_mvp?: string | null
          title?: string
          updated_at?: string
          validation_checklist?: string[]
          validation_risk?: Database["public"]["Enums"]["impact_level"] | null
        }
        Relationships: [
          {
            foreignKeyName: "idea_library_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_library_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_roles: {
        Row: {
          created_at: string
          id: string
          idea_id: string
          role_name: string
          slots_filled: number
          slots_needed: number
        }
        Insert: {
          created_at?: string
          id?: string
          idea_id: string
          role_name: string
          slots_filled?: number
          slots_needed?: number
        }
        Update: {
          created_at?: string
          id?: string
          idea_id?: string
          role_name?: string
          slots_filled?: number
          slots_needed?: number
        }
        Relationships: [
          {
            foreignKeyName: "idea_roles_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_upvotes: {
        Row: {
          created_at: string
          idea_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          idea_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          idea_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_upvotes_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "idea_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ideas: {
        Row: {
          category: string | null
          comments_count: number
          created_at: string
          description: string
          id: string
          image_url: string | null
          link_url: string | null
          looking_for_collaborators: boolean
          stage: string
          tags: string[]
          title: string
          updated_at: string
          upvotes_count: number
          user_id: string
          visibility: string
        }
        Insert: {
          category?: string | null
          comments_count?: number
          created_at?: string
          description: string
          id?: string
          image_url?: string | null
          link_url?: string | null
          looking_for_collaborators?: boolean
          stage?: string
          tags?: string[]
          title: string
          updated_at?: string
          upvotes_count?: number
          user_id: string
          visibility?: string
        }
        Update: {
          category?: string | null
          comments_count?: number
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          link_url?: string | null
          looking_for_collaborators?: boolean
          stage?: string
          tags?: string[]
          title?: string
          updated_at?: string
          upvotes_count?: number
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "ideas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ideas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      incubators: {
        Row: {
          application_url: string | null
          created_at: string
          created_by: string | null
          curator_verified: boolean
          deadline: string | null
          description: string | null
          focus_area: string | null
          id: string
          location: string | null
          logo_url: string | null
          name: string
          remote: boolean
        }
        Insert: {
          application_url?: string | null
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          deadline?: string | null
          description?: string | null
          focus_area?: string | null
          id?: string
          location?: string | null
          logo_url?: string | null
          name: string
          remote?: boolean
        }
        Update: {
          application_url?: string | null
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          deadline?: string | null
          description?: string | null
          focus_area?: string | null
          id?: string
          location?: string | null
          logo_url?: string | null
          name?: string
          remote?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "incubators_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incubators_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      join_requests: {
        Row: {
          created_at: string
          id: string
          idea_id: string
          message: string
          portfolio_url: string | null
          requester_id: string
          responded_at: string | null
          role_id: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          idea_id: string
          message: string
          portfolio_url?: string | null
          requester_id: string
          responded_at?: string | null
          role_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          idea_id?: string
          message?: string
          portfolio_url?: string | null
          requester_id?: string
          responded_at?: string | null
          role_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "join_requests_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "idea_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_articles: {
        Row: {
          body: string
          category: string
          created_at: string
          created_by: string | null
          curator_verified: boolean
          difficulty: Database["public"]["Enums"]["skill_level"]
          edition_year: number | null
          estimated_time: string | null
          id: string
          is_dated: boolean
          last_reviewed: string | null
          learning_curve:
            | Database["public"]["Enums"]["learning_curve_type"]
            | null
          level: Database["public"]["Enums"]["article_level"]
          outcome: string | null
          path: string
          potential_careers: string[]
          prerequisites: string[]
          read_time_min: number | null
          summary: string | null
          tags: string[]
          title: string
          updated_at: string
          why_learn_this: string[]
        }
        Insert: {
          body: string
          category: string
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          difficulty?: Database["public"]["Enums"]["skill_level"]
          edition_year?: number | null
          estimated_time?: string | null
          id?: string
          is_dated?: boolean
          last_reviewed?: string | null
          learning_curve?:
            | Database["public"]["Enums"]["learning_curve_type"]
            | null
          level: Database["public"]["Enums"]["article_level"]
          outcome?: string | null
          path: string
          potential_careers?: string[]
          prerequisites?: string[]
          read_time_min?: number | null
          summary?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          why_learn_this?: string[]
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          difficulty?: Database["public"]["Enums"]["skill_level"]
          edition_year?: number | null
          estimated_time?: string | null
          id?: string
          is_dated?: boolean
          last_reviewed?: string | null
          learning_curve?:
            | Database["public"]["Enums"]["learning_curve_type"]
            | null
          level?: Database["public"]["Enums"]["article_level"]
          outcome?: string | null
          path?: string
          potential_careers?: string[]
          prerequisites?: string[]
          read_time_min?: number | null
          summary?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          why_learn_this?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "learning_articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listings: {
        Row: {
          category: string | null
          contact_phone: string | null
          contact_whatsapp: string | null
          created_at: string
          currency: string
          description: string
          id: string
          image_url: string | null
          listing_type: Database["public"]["Enums"]["marketplace_listing_type"]
          location: string | null
          price_kobo: number | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          currency?: string
          description: string
          id?: string
          image_url?: string | null
          listing_type?: Database["public"]["Enums"]["marketplace_listing_type"]
          location?: string | null
          price_kobo?: number | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          currency?: string
          description?: string
          id?: string
          image_url?: string | null
          listing_type?: Database["public"]["Enums"]["marketplace_listing_type"]
          location?: string | null
          price_kobo?: number | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_listings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string | null
          created_at: string
          id: string
          join_request_id: string | null
          sender_id: string
        }
        Insert: {
          body: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          join_request_id?: string | null
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          join_request_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_join_request_id_fkey"
            columns: ["join_request_id"]
            isOneToOne: false
            referencedRelation: "join_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link_path: string | null
          read_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link_path?: string | null
          read_at?: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link_path?: string | null
          read_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          applicants_count: number | null
          apply_url: string
          category: Database["public"]["Enums"]["opportunity_category"]
          created_at: string
          created_by: string | null
          curator_verified: boolean
          deadline: string | null
          description: string
          eligibility: string | null
          eligibility_flag: boolean
          experience_required: string | null
          id: string
          job_type: string | null
          level: string | null
          location: string | null
          logo_url: string | null
          max_age: number | null
          min_age: number | null
          org: string
          paid: boolean | null
          region: string | null
          relevant_status: Database["public"]["Enums"]["employment_status"][]
          remote: boolean
          salary_range: string | null
          source_ref: string | null
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          applicants_count?: number | null
          apply_url: string
          category: Database["public"]["Enums"]["opportunity_category"]
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          deadline?: string | null
          description: string
          eligibility?: string | null
          eligibility_flag?: boolean
          experience_required?: string | null
          id?: string
          job_type?: string | null
          level?: string | null
          location?: string | null
          logo_url?: string | null
          max_age?: number | null
          min_age?: number | null
          org: string
          paid?: boolean | null
          region?: string | null
          relevant_status?: Database["public"]["Enums"]["employment_status"][]
          remote?: boolean
          salary_range?: string | null
          source_ref?: string | null
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          applicants_count?: number | null
          apply_url?: string
          category?: Database["public"]["Enums"]["opportunity_category"]
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          deadline?: string | null
          description?: string
          eligibility?: string | null
          eligibility_flag?: boolean
          experience_required?: string | null
          id?: string
          job_type?: string | null
          level?: string | null
          location?: string | null
          logo_url?: string | null
          max_age?: number | null
          min_age?: number | null
          org?: string
          paid?: boolean | null
          region?: string | null
          relevant_status?: Database["public"]["Enums"]["employment_status"][]
          remote?: boolean
          salary_range?: string | null
          source_ref?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_match_analyses: {
        Row: {
          created_at: string
          id: string
          match_score: number
          matched_requirements: string[]
          missing_requirements: string[]
          opportunity_id: string
          summary: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          match_score: number
          matched_requirements?: string[]
          missing_requirements?: string[]
          opportunity_id: string
          summary?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          match_score?: number
          matched_requirements?: string[]
          missing_requirements?: string[]
          opportunity_id?: string
          summary?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_match_analyses_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_match_analyses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_match_analyses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_match_digests: {
        Row: {
          created_at: string
          digest_date: string
          match_count: number
          notification_id: string | null
          opportunity_ids: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          digest_date: string
          match_count: number
          notification_id?: string | null
          opportunity_ids: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          digest_date?: string
          match_count?: number
          notification_id?: string | null
          opportunity_ids?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_match_digests_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_match_digests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_match_digests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prep_attempts: {
        Row: {
          answers: Json
          coins_awarded: number
          completed_at: string | null
          field_id: string
          id: string
          question_ids: string[]
          score: number
          started_at: string
          total: number
          user_id: string
        }
        Insert: {
          answers: Json
          coins_awarded?: number
          completed_at?: string | null
          field_id: string
          id?: string
          question_ids: string[]
          score: number
          started_at?: string
          total: number
          user_id: string
        }
        Update: {
          answers?: Json
          coins_awarded?: number
          completed_at?: string | null
          field_id?: string
          id?: string
          question_ids?: string[]
          score?: number
          started_at?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prep_attempts_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "prep_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prep_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prep_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prep_fields: {
        Row: {
          created_at: string
          description: string | null
          icon: string | null
          id: string
          is_published: boolean
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_published?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          is_published?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      prep_questions: {
        Row: {
          correct_option_index: number
          created_at: string
          difficulty: string
          explanation: string | null
          field_id: string
          id: string
          is_coin_gated: boolean
          is_published: boolean
          options: Json
          prompt: string
          unlock_cost: number
        }
        Insert: {
          correct_option_index: number
          created_at?: string
          difficulty?: string
          explanation?: string | null
          field_id: string
          id?: string
          is_coin_gated?: boolean
          is_published?: boolean
          options: Json
          prompt: string
          unlock_cost?: number
        }
        Update: {
          correct_option_index?: number
          created_at?: string
          difficulty?: string
          explanation?: string | null
          field_id?: string
          id?: string
          is_coin_gated?: boolean
          is_published?: boolean
          options?: Json
          prompt?: string
          unlock_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "prep_questions_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "prep_fields"
            referencedColumns: ["id"]
          },
        ]
      }
      prices: {
        Row: {
          category: Database["public"]["Enums"]["product_category"]
          created_at: string
          currency: string
          id: string
          last_updated_at: string
          last_updated_by: string | null
          price_kobo: number
          product_name: string
          unit: string | null
        }
        Insert: {
          category: Database["public"]["Enums"]["product_category"]
          created_at?: string
          currency?: string
          id?: string
          last_updated_at?: string
          last_updated_by?: string | null
          price_kobo: number
          product_name: string
          unit?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["product_category"]
          created_at?: string
          currency?: string
          id?: string
          last_updated_at?: string
          last_updated_by?: string | null
          price_kobo?: number
          product_name?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prices_last_updated_by_fkey"
            columns: ["last_updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prices_last_updated_by_fkey"
            columns: ["last_updated_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          additional_notes: string | null
          age: number | null
          avatar_url: string | null
          business_description: string | null
          created_at: string
          disability_or_health_note: string | null
          exact_location: string | null
          field_of_interest: string | null
          freelance_skill: string | null
          full_name: string | null
          has_seen_app_guide: boolean
          highest_qualification: string | null
          id: string
          industry: string | null
          is_currently_learning: boolean | null
          is_public: boolean
          job_title: string | null
          learning_context: string[]
          onboarding_completed: boolean
          region: string | null
          role: Database["public"]["Enums"]["user_role"]
          scope: string
          show_business_hub: boolean
          skilled_or_unskilled: string | null
          state: string | null
          status: Database["public"]["Enums"]["employment_status"][]
          status_other: string | null
          updated_at: string
        }
        Insert: {
          additional_notes?: string | null
          age?: number | null
          avatar_url?: string | null
          business_description?: string | null
          created_at?: string
          disability_or_health_note?: string | null
          exact_location?: string | null
          field_of_interest?: string | null
          freelance_skill?: string | null
          full_name?: string | null
          has_seen_app_guide?: boolean
          highest_qualification?: string | null
          id: string
          industry?: string | null
          is_currently_learning?: boolean | null
          is_public?: boolean
          job_title?: string | null
          learning_context?: string[]
          onboarding_completed?: boolean
          region?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          scope?: string
          show_business_hub?: boolean
          skilled_or_unskilled?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["employment_status"][]
          status_other?: string | null
          updated_at?: string
        }
        Update: {
          additional_notes?: string | null
          age?: number | null
          avatar_url?: string | null
          business_description?: string | null
          created_at?: string
          disability_or_health_note?: string | null
          exact_location?: string | null
          field_of_interest?: string | null
          freelance_skill?: string | null
          full_name?: string | null
          has_seen_app_guide?: boolean
          highest_qualification?: string | null
          id?: string
          industry?: string | null
          is_currently_learning?: boolean | null
          is_public?: boolean
          job_title?: string | null
          learning_context?: string[]
          onboarding_completed?: boolean
          region?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          scope?: string
          show_business_hub?: boolean
          skilled_or_unskilled?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["employment_status"][]
          status_other?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_delivery_attempts: {
        Row: {
          attempted_at: string
          device_token_id: string | null
          fcm_status: string | null
          id: string
          notification_id: string
          outcome: string
          user_id: string
        }
        Insert: {
          attempted_at?: string
          device_token_id?: string | null
          fcm_status?: string | null
          id?: string
          notification_id: string
          outcome: string
          user_id: string
        }
        Update: {
          attempted_at?: string
          device_token_id?: string | null
          fcm_status?: string | null
          id?: string
          notification_id?: string
          outcome?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_delivery_attempts_device_token_id_fkey"
            columns: ["device_token_id"]
            isOneToOne: false
            referencedRelation: "device_push_tokens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_delivery_attempts_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      push_function_config: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      push_registration_debug: {
        Row: {
          app_version: string | null
          created_at: string
          detail: Json | null
          event: string
          id: string
          platform: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          detail?: Json | null
          event: string
          id?: string
          platform?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          created_at?: string
          detail?: Json | null
          event?: string
          id?: string
          platform?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      rejected_opportunities: {
        Row: {
          category: string
          could_revisit_if: string | null
          created_at: string
          created_by: string | null
          evidence: string[] | null
          hypothesis: string
          id: string
          rejection_reason: string
          title: string
        }
        Insert: {
          category: string
          could_revisit_if?: string | null
          created_at?: string
          created_by?: string | null
          evidence?: string[] | null
          hypothesis: string
          id?: string
          rejection_reason: string
          title: string
        }
        Update: {
          category?: string
          could_revisit_if?: string | null
          created_at?: string
          created_by?: string | null
          evidence?: string[] | null
          hypothesis?: string
          id?: string
          rejection_reason?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rejected_opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rejected_opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          content_id: string
          content_preview: string
          content_type: Database["public"]["Enums"]["report_content_type"]
          created_at: string
          details: string | null
          id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reported_user_id: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["report_status"]
        }
        Insert: {
          content_id: string
          content_preview: string
          content_type: Database["public"]["Enums"]["report_content_type"]
          created_at?: string
          details?: string | null
          id?: string
          reason: Database["public"]["Enums"]["report_reason"]
          reported_user_id: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          content_id?: string
          content_preview?: string
          content_type?: Database["public"]["Enums"]["report_content_type"]
          created_at?: string
          details?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reported_user_id?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_businesses: {
        Row: {
          business_id: string
          saved_at: string
          user_id: string
        }
        Insert: {
          business_id: string
          saved_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_businesses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_businesses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_businesses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_ideas: {
        Row: {
          idea_id: string
          saved_at: string
          user_id: string
        }
        Insert: {
          idea_id: string
          saved_at?: string
          user_id: string
        }
        Update: {
          idea_id?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_ideas_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_ideas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_ideas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_opportunities: {
        Row: {
          opportunity_id: string
          saved_at: string
          seen: boolean
          status: Database["public"]["Enums"]["application_status"]
          status_updated_at: string
          user_id: string
        }
        Insert: {
          opportunity_id: string
          saved_at?: string
          seen?: boolean
          status?: Database["public"]["Enums"]["application_status"]
          status_updated_at?: string
          user_id: string
        }
        Update: {
          opportunity_id?: string
          saved_at?: string
          seen?: boolean
          status?: Database["public"]["Enums"]["application_status"]
          status_updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_opportunities_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_opportunities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_opportunities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_resources: {
        Row: {
          resource_id: string
          saved_at: string
          user_id: string
        }
        Insert: {
          resource_id: string
          saved_at?: string
          user_id: string
        }
        Update: {
          resource_id?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "skill_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_resources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_resources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_resources: {
        Row: {
          created_at: string
          created_by: string | null
          curator_verified: boolean
          duration_hours: number | null
          id: string
          is_free: boolean
          level: Database["public"]["Enums"]["skill_level"]
          provider: string | null
          rating: number | null
          resource_type: string
          skill_id: string
          source_ref: string | null
          title: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          duration_hours?: number | null
          id?: string
          is_free?: boolean
          level?: Database["public"]["Enums"]["skill_level"]
          provider?: string | null
          rating?: number | null
          resource_type?: string
          skill_id: string
          source_ref?: string | null
          title: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          curator_verified?: boolean
          duration_hours?: number | null
          id?: string
          is_free?: boolean
          level?: Database["public"]["Enums"]["skill_level"]
          provider?: string | null
          rating?: number | null
          resource_type?: string
          skill_id?: string
          source_ref?: string | null
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skill_resources_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          category: string
          created_at: string
          id: string
          name: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      unlock_attempts: {
        Row: {
          coin_balance_at_attempt: number
          cost: number
          course_id: string | null
          created_at: string
          id: string
          prep_item_id: string | null
          succeeded: boolean
          user_id: string
        }
        Insert: {
          coin_balance_at_attempt: number
          cost: number
          course_id?: string | null
          created_at?: string
          id?: string
          prep_item_id?: string | null
          succeeded: boolean
          user_id: string
        }
        Update: {
          coin_balance_at_attempt?: number
          cost?: number
          course_id?: string | null
          created_at?: string
          id?: string
          prep_item_id?: string | null
          succeeded?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unlock_attempts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unlock_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unlock_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_coins: {
        Row: {
          balance: number
          last_daily_checkin_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          last_daily_checkin_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          last_daily_checkin_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_coins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_coins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_core_streaks: {
        Row: {
          current_streak_days: number
          last_activity_at: string | null
          last_activity_kind: string | null
          longest_streak_days: number
          streak_last_counted_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          current_streak_days?: number
          last_activity_at?: string | null
          last_activity_kind?: string | null
          longest_streak_days?: number
          streak_last_counted_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak_days?: number
          last_activity_at?: string | null
          last_activity_kind?: string | null
          longest_streak_days?: number
          streak_last_counted_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_core_streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_core_streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_skill_resources: {
        Row: {
          completed_at: string
          resource_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          resource_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skill_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "skill_resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skill_resources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skill_resources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_skills: {
        Row: {
          added_at: string
          level: Database["public"]["Enums"]["skill_level"]
          progress_percent: number
          skill_id: string
          user_id: string
        }
        Insert: {
          added_at?: string
          level?: Database["public"]["Enums"]["skill_level"]
          progress_percent?: number
          skill_id: string
          user_id: string
        }
        Update: {
          added_at?: string
          level?: Database["public"]["Enums"]["skill_level"]
          progress_percent?: number
          skill_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      prep_questions_public: {
        Row: {
          created_at: string | null
          difficulty: string | null
          explanation: string | null
          field_id: string | null
          id: string | null
          is_coin_gated: boolean | null
          is_published: boolean | null
          options: Json | null
          prompt: string | null
          unlock_cost: number | null
        }
        Insert: {
          created_at?: string | null
          difficulty?: string | null
          explanation?: string | null
          field_id?: string | null
          id?: string | null
          is_coin_gated?: boolean | null
          is_published?: boolean | null
          options?: Json | null
          prompt?: string | null
          unlock_cost?: number | null
        }
        Update: {
          created_at?: string | null
          difficulty?: string | null
          explanation?: string | null
          field_id?: string | null
          id?: string | null
          is_coin_gated?: boolean | null
          is_published?: boolean | null
          options?: Json | null
          prompt?: string | null
          unlock_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prep_questions_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "prep_fields"
            referencedColumns: ["id"]
          },
        ]
      }
      public_core_streaks: {
        Row: {
          current_streak_days: number | null
          longest_streak_days: number | null
          user_id: string | null
        }
        Insert: {
          current_streak_days?: number | null
          longest_streak_days?: number | null
          user_id?: string | null
        }
        Update: {
          current_streak_days?: number | null
          longest_streak_days?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_core_streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_core_streaks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          full_name: string | null
          id: string | null
        }
        Insert: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
        }
        Update: {
          avatar_url?: string | null
          full_name?: string | null
          id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      award_daily_checkin_coin: {
        Args: never
        Returns: {
          awarded: boolean
          balance: number
        }[]
      }
      bump_core_streak: {
        Args: { p_kind: string; p_user_id: string }
        Returns: undefined
      }
      claim_push_token: {
        Args: { p_fcm_token: string; p_platform?: string }
        Returns: undefined
      }
      delete_own_account: { Args: never; Returns: undefined }
      get_push_secret: { Args: { secret_name: string }; Returns: string }
      grade_prep_attempt: {
        Args: { p_answers: Json; p_field_id: string; p_question_ids: string[] }
        Returns: {
          answer_key: Json
          attempt_id: string
          coins_awarded: number
          new_balance: number
          score: number
          total: number
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      is_curator_or_admin: { Args: never; Returns: boolean }
      is_profile_public: { Args: { p_user_id: string }; Returns: boolean }
      log_admin_action: {
        Args: {
          p_action: string
          p_record_id: string
          p_summary: string
          p_table_name: string
        }
        Returns: undefined
      }
      notify_followers_of_post: {
        Args: {
          p_author_id: string
          p_content_kind: string
          p_link_path: string
          p_title: string
        }
        Returns: undefined
      }
      record_growth_hub_visit: { Args: never; Returns: undefined }
      release_push_token: { Args: { p_fcm_token: string }; Returns: undefined }
      send_come_back_reminders: { Args: never; Returns: undefined }
      send_deadline_reminders: { Args: never; Returns: undefined }
      send_getting_started_reminders: { Args: never; Returns: undefined }
      send_opportunity_match_notifications: { Args: never; Returns: undefined }
      unlock_course: {
        Args: { p_course_id: string }
        Returns: {
          new_balance: number
          reason: string
          success: boolean
        }[]
      }
    }
    Enums: {
      application_status:
        | "saved"
        | "applied"
        | "interviewing"
        | "rejected"
        | "accepted"
      article_level:
        | "welcome"
        | "beginner"
        | "intermediate"
        | "advanced"
        | "practical"
      employment_status:
        | "student"
        | "employed"
        | "self_employed"
        | "unemployed"
        | "freelancer"
        | "other"
      idea_confidence_level: "high" | "medium" | "low"
      impact_level: "low" | "medium" | "high"
      learning_curve_type: "beginner_friendly" | "moderate" | "steep"
      marketplace_listing_type: "sell" | "buy" | "collaborate" | "service"
      notification_type:
        | "join_request_received"
        | "join_request_accepted"
        | "join_request_declined"
        | "new_message"
        | "deadline_reminder"
        | "opportunity_match"
        | "idea_upvote"
        | "system"
        | "idea_comment"
        | "getting_started_reminder"
        | "come_back_reminder"
        | "followed_user_post"
      opportunity_category:
        | "scholarship"
        | "grant"
        | "hackathon"
        | "fellowship"
        | "internship"
        | "competition"
        | "job_gig"
      product_category: "food" | "fuel_energy" | "building_materials"
      report_content_type: "message" | "idea" | "idea_comment"
      report_reason:
        | "spam"
        | "harassment_or_bullying"
        | "hate_speech"
        | "inappropriate_content"
        | "scam_or_fraud"
        | "misinformation"
        | "other"
      report_status: "open" | "reviewed" | "dismissed"
      skill_level: "beginner" | "intermediate" | "advanced"
      user_role: "user" | "curator" | "admin" | "editorial"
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
    Enums: {
      application_status: [
        "saved",
        "applied",
        "interviewing",
        "rejected",
        "accepted",
      ],
      article_level: [
        "welcome",
        "beginner",
        "intermediate",
        "advanced",
        "practical",
      ],
      employment_status: [
        "student",
        "employed",
        "self_employed",
        "unemployed",
        "freelancer",
        "other",
      ],
      idea_confidence_level: ["high", "medium", "low"],
      impact_level: ["low", "medium", "high"],
      learning_curve_type: ["beginner_friendly", "moderate", "steep"],
      marketplace_listing_type: ["sell", "buy", "collaborate", "service"],
      notification_type: [
        "join_request_received",
        "join_request_accepted",
        "join_request_declined",
        "new_message",
        "deadline_reminder",
        "opportunity_match",
        "idea_upvote",
        "system",
        "idea_comment",
        "getting_started_reminder",
        "come_back_reminder",
        "followed_user_post",
      ],
      opportunity_category: [
        "scholarship",
        "grant",
        "hackathon",
        "fellowship",
        "internship",
        "competition",
        "job_gig",
      ],
      product_category: ["food", "fuel_energy", "building_materials"],
      report_content_type: ["message", "idea", "idea_comment"],
      report_reason: [
        "spam",
        "harassment_or_bullying",
        "hate_speech",
        "inappropriate_content",
        "scam_or_fraud",
        "misinformation",
        "other",
      ],
      report_status: ["open", "reviewed", "dismissed"],
      skill_level: ["beginner", "intermediate", "advanced"],
      user_role: ["user", "curator", "admin", "editorial"],
    },
  },
} as const
