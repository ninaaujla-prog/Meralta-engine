export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      allowed_emails: {
        Row: { email: string; display_name: string; created_at: string };
        Insert: { email: string; display_name: string; created_at?: string };
        Update: { email?: string; display_name?: string; created_at?: string };
        Relationships: never[];
      };
      user_profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          avatar_color: string;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name: string;
          avatar_color?: string;
          created_at?: string;
        };
        Update: {
          email?: string;
          display_name?: string;
          avatar_color?: string;
        };
        Relationships: [];
      };
      seeds: {
        Row: {
          id: string;
          url: string | null;
          raw_text: string | null;
          submitted_by: string | null;
          submitted_at: string;
          processed_at: string | null;
          status: "pending" | "processing" | "processed" | "failed";
          error_message: string | null;
        };
        Insert: {
          id?: string;
          url?: string | null;
          raw_text?: string | null;
          submitted_by?: string | null;
          submitted_at?: string;
          processed_at?: string | null;
          status?: "pending" | "processing" | "processed" | "failed";
          error_message?: string | null;
        };
        Update: {
          url?: string | null;
          raw_text?: string | null;
          processed_at?: string | null;
          status?: "pending" | "processing" | "processed" | "failed";
          error_message?: string | null;
        };
        Relationships: [];
      };
      generation_batches: {
        Row: {
          id: string;
          type: "monday_drop" | "midweek_hot" | "manual" | "seed_processing";
          triggered_by: string | null;
          status: "pending" | "running" | "complete" | "failed";
          market_intel_summary: string | null;
          concepts_generated: number;
          trigger_job_id: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          type: "monday_drop" | "midweek_hot" | "manual" | "seed_processing";
          triggered_by?: string | null;
          status?: "pending" | "running" | "complete" | "failed";
          market_intel_summary?: string | null;
          concepts_generated?: number;
          trigger_job_id?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          status?: "pending" | "running" | "complete" | "failed";
          market_intel_summary?: string | null;
          concepts_generated?: number;
          trigger_job_id?: string | null;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      concepts: {
        Row: {
          id: string;
          sibling_group_id: string | null;
          sibling_role: "primary" | "angle_b" | "angle_c" | "angle_d";
          source_seed_id: string | null;
          generation_batch_id: string | null;
          stage:
            | "triage"
            | "viability"
            | "development"
            | "pitching"
            | "in_prep"
            | "delivered"
            | "shelved"
            | "pass";
          title: string;
          logline: string | null;
          seed_text: string | null;
          seed_url: string | null;
          why_now: string | null;
          theme: string | null;
          format:
            | "feature_doc"
            | "limited_series"
            | "ongoing_series"
            | "anthology"
            | "reality"
            | "hybrid"
            | null;
          episode_count: string | null;
          runtime: string | null;
          tone: string | null;
          access_required: string | null;
          access_difficulty: "low" | "medium" | "high" | null;
          visual_approach: string | null;
          potential_buyers: Json;
          comparables: string | null;
          competitive_flag: string | null;
          smriti_flag: boolean;
          smriti_flag_reason: string | null;
          confidence_score: number | null;
          next_steps: string | null;
          priority: string | null;
          genre: string | null;
          partners: string | null;
          director: string | null;
          writer_showrunner: string | null;
          point_exec: string | null;
          status_and_action_items: string | null;
          legal_status: string | null;
          target_distributor: string | null;
          pitch_deck_url: string | null;
          story_doc_url: string | null;
          triage_recommendation: "advance" | "shelve" | "kill" | null;
          triage_top_confirms: string | null;
          viability_access_rating: "low" | "medium" | "high" | null;
          viability_archival_assets: string | null;
          viability_ip_rights: string | null;
          viability_competitive_intel: string | null;
          viability_buyer_landscape: Json;
          viability_budget_considerations: string | null;
          viability_recommendation: "green_light" | "conditional" | "pass" | null;
          viability_researched_at: string | null;
          treatment_logline: string | null;
          treatment_synopsis: string | null;
          treatment_key_characters: string | null;
          treatment_narrative_structure: string | null;
          treatment_visual_approach: string | null;
          treatment_comparables: string | null;
          treatment_market_positioning: string | null;
          treatment_drafted_at: string | null;
          keywords: string | null;
          pass_note: string | null;
          is_hot: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sibling_group_id?: string | null;
          sibling_role?: "primary" | "angle_b" | "angle_c" | "angle_d";
          source_seed_id?: string | null;
          generation_batch_id?: string | null;
          stage?: string;
          title: string;
          logline?: string | null;
          seed_text?: string | null;
          seed_url?: string | null;
          why_now?: string | null;
          theme?: string | null;
          format?: string | null;
          episode_count?: string | null;
          runtime?: string | null;
          tone?: string | null;
          access_required?: string | null;
          access_difficulty?: string | null;
          visual_approach?: string | null;
          potential_buyers?: Json;
          comparables?: string | null;
          competitive_flag?: string | null;
          smriti_flag?: boolean;
          smriti_flag_reason?: string | null;
          confidence_score?: number | null;
          next_steps?: string | null;
          priority?: string | null;
          genre?: string | null;
          partners?: string | null;
          director?: string | null;
          writer_showrunner?: string | null;
          point_exec?: string | null;
          status_and_action_items?: string | null;
          legal_status?: string | null;
          target_distributor?: string | null;
          pitch_deck_url?: string | null;
          story_doc_url?: string | null;
          triage_recommendation?: string | null;
          triage_top_confirms?: string | null;
          keywords?: string | null;
          pass_note?: string | null;
          is_hot?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          sibling_group_id?: string | null;
          sibling_role?: string;
          stage?: string;
          title?: string;
          logline?: string | null;
          seed_text?: string | null;
          seed_url?: string | null;
          why_now?: string | null;
          theme?: string | null;
          format?: string | null;
          episode_count?: string | null;
          runtime?: string | null;
          tone?: string | null;
          access_required?: string | null;
          access_difficulty?: string | null;
          visual_approach?: string | null;
          potential_buyers?: Json;
          comparables?: string | null;
          competitive_flag?: string | null;
          smriti_flag?: boolean;
          smriti_flag_reason?: string | null;
          confidence_score?: number | null;
          next_steps?: string | null;
          priority?: string | null;
          genre?: string | null;
          partners?: string | null;
          director?: string | null;
          writer_showrunner?: string | null;
          point_exec?: string | null;
          status_and_action_items?: string | null;
          legal_status?: string | null;
          target_distributor?: string | null;
          pitch_deck_url?: string | null;
          story_doc_url?: string | null;
          triage_recommendation?: string | null;
          triage_top_confirms?: string | null;
          keywords?: string | null;
          pass_note?: string | null;
          viability_access_rating?: string | null;
          viability_archival_assets?: string | null;
          viability_ip_rights?: string | null;
          viability_competitive_intel?: string | null;
          viability_buyer_landscape?: Json;
          viability_budget_considerations?: string | null;
          viability_recommendation?: string | null;
          viability_researched_at?: string | null;
          treatment_logline?: string | null;
          treatment_synopsis?: string | null;
          treatment_key_characters?: string | null;
          treatment_narrative_structure?: string | null;
          treatment_visual_approach?: string | null;
          treatment_comparables?: string | null;
          treatment_market_positioning?: string | null;
          treatment_drafted_at?: string | null;
          is_hot?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      concept_actions: {
        Row: {
          id: string;
          concept_id: string;
          user_id: string;
          action: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          concept_id: string;
          user_id: string;
          action: string;
          payload?: Json;
          created_at?: string;
        };
        Update: {
          payload?: Json;
        };
        Relationships: [];
      };
      concept_notes: {
        Row: {
          id: string;
          concept_id: string;
          user_id: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          concept_id: string;
          user_id: string;
          body: string;
          created_at?: string;
        };
        Update: {
          body?: string;
        };
        Relationships: [];
      };
      standing_ideas: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          format: string | null;
          target_buyers: string | null;
          status: string;
          point_exec: string | null;
          last_brief_at: string | null;
          last_brief_content: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          format?: string | null;
          target_buyers?: string | null;
          status?: string;
          point_exec?: string | null;
          last_brief_at?: string | null;
          last_brief_content?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          format?: string | null;
          target_buyers?: string | null;
          status?: string;
          point_exec?: string | null;
          last_brief_at?: string | null;
          last_brief_content?: Json | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      do_not_regenerate: {
        Row: {
          id: string;
          title: string;
          reason: "active_development" | "passed" | "killed";
          original_concept_id: string | null;
          added_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          reason: "active_development" | "passed" | "killed";
          original_concept_id?: string | null;
          added_at?: string;
        };
        Update: {
          title?: string;
          reason?: "active_development" | "passed" | "killed";
          original_concept_id?: string | null;
        };
        Relationships: [];
      };
      market_intel: {
        Row: {
          id: string;
          week_of: string;
          summary: string | null;
          items: Json;
          standing_ideas_updates: Json;
          competitive_flags: Json;
          generation_batch_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          week_of: string;
          summary?: string | null;
          items?: Json;
          standing_ideas_updates?: Json;
          competitive_flags?: Json;
          generation_batch_id?: string | null;
          created_at?: string;
        };
        Update: {
          summary?: string | null;
          items?: Json;
          standing_ideas_updates?: Json;
          competitive_flags?: Json;
        };
        Relationships: [];
      };
      buyer_intel: {
        Row: {
          id: string;
          content: string;
          source: string | null;
          added_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          content: string;
          source?: string | null;
          added_by?: string | null;
          created_at?: string;
        };
        Update: {
          content?: string;
          source?: string | null;
        };
        Relationships: [];
      };
      taste_profile: {
        Row: {
          id: string;
          version: number;
          derived_from: string | null;
          profile_content: string;
          is_active: boolean;
          last_edited_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          version?: number;
          derived_from?: string | null;
          profile_content: string;
          is_active?: boolean;
          last_edited_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          profile_content?: string;
          is_active?: boolean;
          last_edited_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Concept = Tables<"concepts">;
export type Seed = Tables<"seeds">;
export type GenerationBatch = Tables<"generation_batches">;
export type ConceptAction = Tables<"concept_actions">;
export type ConceptNote = Tables<"concept_notes">;
export type StandingIdea = Tables<"standing_ideas">;
export type MarketIntel = Tables<"market_intel">;
export type BuyerIntel = Tables<"buyer_intel">;
export type TasteProfile = Tables<"taste_profile">;
export type UserProfile = Tables<"user_profiles">;
