export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      assessment_adjustments: {
        Row: {
          assessment_id: string;
          category: string;
          created_at: string;
          doctor_id: string;
          id: string;
          new_score: number;
          new_total: number;
          previous_score: number;
          previous_total: number;
          reason: string;
        };
        ComputedFields: never;
        Insert: {
          assessment_id: string;
          category: string;
          created_at?: string;
          doctor_id: string;
          id?: string;
          new_score: number;
          new_total: number;
          previous_score: number;
          previous_total: number;
          reason: string;
        };
        Update: {
          assessment_id?: string;
          category?: string;
          created_at?: string;
          doctor_id?: string;
          id?: string;
          new_score?: number;
          new_total?: number;
          previous_score?: number;
          previous_total?: number;
          reason?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_adjustments_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessment_results";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_results: {
        Row: {
          clinical_rating: string | null;
          clinical_rating_note: string;
          created_at: string;
          encounter_id: string;
          id: string;
          original_score: number;
          report: NonNullable<Json>;
          reviewed_at: string | null;
          reviewed_by: string | null;
          score: number;
          status: string;
          submission: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          clinical_rating?: string | null;
          clinical_rating_note?: string;
          created_at?: string;
          encounter_id: string;
          id?: string;
          original_score?: number;
          report: NonNullable<Json>;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          score?: number;
          status?: string;
          submission: NonNullable<Json>;
        };
        Update: {
          clinical_rating?: string | null;
          clinical_rating_note?: string;
          created_at?: string;
          encounter_id?: string;
          id?: string;
          original_score?: number;
          report?: NonNullable<Json>;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          score?: number;
          status?: string;
          submission?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_results_encounter_id_fkey";
            columns: ["encounter_id"];
            isOneToOne: true;
            referencedRelation: "encounters";
            referencedColumns: ["id"];
          },
        ];
      };
      assignments: {
        Row: {
          archived_at: string | null;
          case_id: string | null;
          created_at: string;
          doctor_id: string;
          due_at: string | null;
          group_id: string | null;
          id: string;
          instructions: string;
          kind: string;
          student_id: string | null;
          title: string;
          university_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          case_id?: string | null;
          created_at?: string;
          doctor_id: string;
          due_at?: string | null;
          group_id?: string | null;
          id?: string;
          instructions?: string;
          kind?: string;
          student_id?: string | null;
          title: string;
          university_id: string;
        };
        Update: {
          archived_at?: string | null;
          case_id?: string | null;
          created_at?: string;
          doctor_id?: string;
          due_at?: string | null;
          group_id?: string | null;
          id?: string;
          instructions?: string;
          kind?: string;
          student_id?: string | null;
          title?: string;
          university_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assignments_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignments_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "clinical_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assignments_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: string;
          notes: string;
          target_id: string;
          target_label: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          notes?: string;
          target_id?: string;
          target_label?: string;
          target_type?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          notes?: string;
          target_id?: string;
          target_label?: string;
          target_type?: string;
        };
        Relationships: [];
      };
      case_approvals: {
        Row: {
          case_id: string;
          comments: string;
          created_at: string;
          decision: string;
          doctor_id: string;
          id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          comments?: string;
          created_at?: string;
          decision: string;
          doctor_id: string;
          id?: string;
          version: number;
        };
        Update: {
          case_id?: string;
          comments?: string;
          created_at?: string;
          decision?: string;
          doctor_id?: string;
          id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "case_approvals_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      case_search_vectors: {
        Row: {
          case_id: string;
          content_hash: string;
          embedding: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          content_hash: string;
          embedding: string;
          updated_at?: string;
        };
        Update: {
          case_id?: string;
          content_hash?: string;
          embedding?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "case_search_vectors_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: true;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      clinical_cases: {
        Row: {
          ai_generated: boolean;
          approved_at: string | null;
          approved_by: string | null;
          case_type: string;
          created_at: string;
          created_by: string | null;
          difficulty: string;
          estimated_minutes: number;
          id: string;
          learning_objectives: NonNullable<Json>;
          patient_public: NonNullable<Json>;
          published_at: string | null;
          review_comments: string;
          specialty: string;
          status: string;
          summary: string;
          summary_ar: string;
          title: string;
          title_ar: string;
          topic: string;
          university_id: string | null;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          ai_generated?: boolean;
          approved_at?: string | null;
          approved_by?: string | null;
          case_type?: string;
          created_at?: string;
          created_by?: string | null;
          difficulty?: string;
          estimated_minutes?: number;
          id?: string;
          learning_objectives?: NonNullable<Json>;
          patient_public?: NonNullable<Json>;
          published_at?: string | null;
          review_comments?: string;
          specialty?: string;
          status?: string;
          summary?: string;
          summary_ar?: string;
          title: string;
          title_ar?: string;
          topic?: string;
          university_id?: string | null;
          updated_at?: string;
          version?: number;
        };
        Update: {
          ai_generated?: boolean;
          approved_at?: string | null;
          approved_by?: string | null;
          case_type?: string;
          created_at?: string;
          created_by?: string | null;
          difficulty?: string;
          estimated_minutes?: number;
          id?: string;
          learning_objectives?: NonNullable<Json>;
          patient_public?: NonNullable<Json>;
          published_at?: string | null;
          review_comments?: string;
          specialty?: string;
          status?: string;
          summary?: string;
          summary_ar?: string;
          title?: string;
          title_ar?: string;
          topic?: string;
          university_id?: string | null;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "clinical_cases_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      clinical_group_members: {
        Row: {
          added_by: string | null;
          created_at: string;
          group_id: string;
          member_role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          created_at?: string;
          group_id: string;
          member_role: string;
          user_id: string;
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          group_id?: string;
          member_role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinical_group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "clinical_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      clinical_groups: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          name: string;
          university_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          name: string;
          university_id: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          name?: string;
          university_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinical_groups_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      clinical_keys: {
        Row: {
          apical_diagnosis: string;
          case_id: string;
          common_mistakes: NonNullable<Json>;
          critical_findings: NonNullable<Json>;
          diagnosis: string;
          differentials: NonNullable<Json>;
          expected_findings: string;
          follow_up: string;
          interpretation: string;
          negative_findings: NonNullable<Json>;
          objectives: NonNullable<Json>;
          patient_education: string;
          pulpal_diagnosis: string;
          radiographic_interpretation: string;
          reading_list: NonNullable<Json>;
          reasoning: string;
          rubric: NonNullable<Json>;
          treatment_plan: string;
        };
        ComputedFields: never;
        Insert: {
          apical_diagnosis?: string;
          case_id: string;
          common_mistakes?: NonNullable<Json>;
          critical_findings?: NonNullable<Json>;
          diagnosis: string;
          differentials: NonNullable<Json>;
          expected_findings: string;
          follow_up?: string;
          interpretation?: string;
          negative_findings?: NonNullable<Json>;
          objectives: NonNullable<Json>;
          patient_education?: string;
          pulpal_diagnosis?: string;
          radiographic_interpretation?: string;
          reading_list?: NonNullable<Json>;
          reasoning: string;
          rubric: NonNullable<Json>;
          treatment_plan: string;
        };
        Update: {
          apical_diagnosis?: string;
          case_id?: string;
          common_mistakes?: NonNullable<Json>;
          critical_findings?: NonNullable<Json>;
          diagnosis?: string;
          differentials?: NonNullable<Json>;
          expected_findings?: string;
          follow_up?: string;
          interpretation?: string;
          negative_findings?: NonNullable<Json>;
          objectives?: NonNullable<Json>;
          patient_education?: string;
          pulpal_diagnosis?: string;
          radiographic_interpretation?: string;
          reading_list?: NonNullable<Json>;
          reasoning?: string;
          rubric?: NonNullable<Json>;
          treatment_plan?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clinical_keys_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: true;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      doctor_settings: {
        Row: {
          can_publish_cases: boolean;
          can_review_assessments: boolean;
          can_view_all_students: boolean;
          doctor_id: string;
          specialties: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          can_publish_cases?: boolean;
          can_review_assessments?: boolean;
          can_view_all_students?: boolean;
          doctor_id: string;
          specialties?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          can_publish_cases?: boolean;
          can_review_assessments?: boolean;
          can_view_all_students?: boolean;
          doctor_id?: string;
          specialties?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      doctor_students: {
        Row: {
          assigned_by: string | null;
          created_at: string;
          doctor_id: string;
          ended_at: string | null;
          ended_by: string | null;
          id: string;
          note: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_by?: string | null;
          created_at?: string;
          doctor_id: string;
          ended_at?: string | null;
          ended_by?: string | null;
          id?: string;
          note?: string;
          student_id: string;
        };
        Update: {
          assigned_by?: string | null;
          created_at?: string;
          doctor_id?: string;
          ended_at?: string | null;
          ended_by?: string | null;
          id?: string;
          note?: string;
          student_id?: string;
        };
        Relationships: [];
      };
      encounter_actions: {
        Row: {
          created_at: string;
          description: string;
          details: NonNullable<Json>;
          encounter_id: string;
          id: string;
          kind: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description: string;
          details?: NonNullable<Json>;
          encounter_id: string;
          id?: string;
          kind: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          details?: NonNullable<Json>;
          encounter_id?: string;
          id?: string;
          kind?: string;
        };
        Relationships: [
          {
            foreignKeyName: "encounter_actions_encounter_id_fkey";
            columns: ["encounter_id"];
            isOneToOne: false;
            referencedRelation: "encounters";
            referencedColumns: ["id"];
          },
        ];
      };
      encounter_messages: {
        Row: {
          content: string;
          created_at: string;
          encounter_id: string;
          fact_ids: NonNullable<Json>;
          id: string;
          parts: NonNullable<Json>;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          encounter_id: string;
          fact_ids?: NonNullable<Json>;
          id?: string;
          parts?: NonNullable<Json>;
          role: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          encounter_id?: string;
          fact_ids?: NonNullable<Json>;
          id?: string;
          parts?: NonNullable<Json>;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "encounter_messages_encounter_id_fkey";
            columns: ["encounter_id"];
            isOneToOne: false;
            referencedRelation: "encounters";
            referencedColumns: ["id"];
          },
        ];
      };
      encounter_submissions: {
        Row: {
          data: NonNullable<Json>;
          encounter_id: string;
          submitted_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          data?: NonNullable<Json>;
          encounter_id: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Update: {
          data?: NonNullable<Json>;
          encounter_id?: string;
          submitted_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "encounter_submissions_encounter_id_fkey";
            columns: ["encounter_id"];
            isOneToOne: true;
            referencedRelation: "encounters";
            referencedColumns: ["id"];
          },
        ];
      };
      encounters: {
        Row: {
          attempt_number: number;
          case_id: string;
          case_version: number;
          completed_at: string | null;
          created_at: string;
          id: string;
          interview_ended_at: string | null;
          is_preview: boolean;
          language: string;
          mode: string;
          notes: string;
          status: string;
          time_limit_minutes: number | null;
          title: string;
          university_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_number?: number;
          case_id: string;
          case_version: number;
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          interview_ended_at?: string | null;
          is_preview?: boolean;
          language?: string;
          mode?: string;
          notes?: string;
          status?: string;
          time_limit_minutes?: number | null;
          title: string;
          university_id?: string | null;
          user_id: string;
        };
        Update: {
          attempt_number?: number;
          case_id?: string;
          case_version?: number;
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          interview_ended_at?: string | null;
          is_preview?: boolean;
          language?: string;
          mode?: string;
          notes?: string;
          status?: string;
          time_limit_minutes?: number | null;
          title?: string;
          university_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "encounters_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      examinations: {
        Row: {
          case_id: string;
          id: string;
          image_path: string;
          instructions: string;
          interpretation: string;
          name: string;
          name_ar: string;
          recommended: boolean;
          result: string;
          result_ar: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          id: string;
          image_path?: string;
          instructions?: string;
          interpretation?: string;
          name: string;
          name_ar?: string;
          recommended?: boolean;
          result: string;
          result_ar?: string;
          sort_order?: number;
        };
        Update: {
          case_id?: string;
          id?: string;
          image_path?: string;
          instructions?: string;
          interpretation?: string;
          name?: string;
          name_ar?: string;
          recommended?: boolean;
          result?: string;
          result_ar?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "examinations_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      handover_summaries: {
        Row: {
          archived_at: string | null;
          author_id: string;
          confirmed_at: string | null;
          confirmed_by: string | null;
          confirmed_summary: Json | null;
          created_at: string;
          generation_error: string;
          id: string;
          language: string;
          notes: string;
          reviewed_at: string | null;
          revision: number;
          status: string;
          summary: NonNullable<Json>;
          university_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          author_id: string;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          confirmed_summary?: Json | null;
          created_at?: string;
          generation_error?: string;
          id?: string;
          language?: string;
          notes: string;
          reviewed_at?: string | null;
          revision?: number;
          status?: string;
          summary: NonNullable<Json>;
          university_id: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          author_id?: string;
          confirmed_at?: string | null;
          confirmed_by?: string | null;
          confirmed_summary?: Json | null;
          created_at?: string;
          generation_error?: string;
          id?: string;
          language?: string;
          notes?: string;
          reviewed_at?: string | null;
          revision?: number;
          status?: string;
          summary?: NonNullable<Json>;
          university_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "handover_summaries_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      handover_summary_revisions: {
        Row: {
          actor_id: string;
          created_at: string;
          handover_id: string;
          id: string;
          kind: string;
          notes: string;
          revision: number;
          summary: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          actor_id: string;
          created_at?: string;
          handover_id: string;
          id?: string;
          kind: string;
          notes: string;
          revision: number;
          summary: NonNullable<Json>;
        };
        Update: {
          actor_id?: string;
          created_at?: string;
          handover_id?: string;
          id?: string;
          kind?: string;
          notes?: string;
          revision?: number;
          summary?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "handover_summary_revisions_handover_id_fkey";
            columns: ["handover_id"];
            isOneToOne: false;
            referencedRelation: "handover_summaries";
            referencedColumns: ["id"];
          },
        ];
      };
      patient_facts: {
        Row: {
          case_id: string;
          facts: NonNullable<Json>;
          identity: NonNullable<Json>;
          personality: string;
          personality_type: string;
          voice: string;
        };
        ComputedFields: never;
        Insert: {
          case_id: string;
          facts: NonNullable<Json>;
          identity: NonNullable<Json>;
          personality: string;
          personality_type?: string;
          voice?: string;
        };
        Update: {
          case_id?: string;
          facts?: NonNullable<Json>;
          identity?: NonNullable<Json>;
          personality?: string;
          personality_type?: string;
          voice?: string;
        };
        Relationships: [
          {
            foreignKeyName: "patient_facts_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: true;
            referencedRelation: "clinical_cases";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_settings: {
        Row: {
          id: boolean;
          invitation_expiry_days: number;
          student_signup_open: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          invitation_expiry_days?: number;
          student_signup_open?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: boolean;
          invitation_expiry_days?: number;
          student_signup_open?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          academic_year: string;
          avatar_url: string;
          created_at: string;
          display_name: string;
          email: string;
          email_notifications: boolean;
          id: string;
          interests: string;
          large_text: boolean;
          last_login_at: string | null;
          learning_preferences: string;
          preferred_language: string;
          reduced_motion: boolean;
          specialties: string;
          status: string;
          status_changed_at: string | null;
          status_reason: string;
          university: string;
          university_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          academic_year?: string;
          avatar_url?: string;
          created_at?: string;
          display_name?: string;
          email?: string;
          email_notifications?: boolean;
          id: string;
          interests?: string;
          large_text?: boolean;
          last_login_at?: string | null;
          learning_preferences?: string;
          preferred_language?: string;
          reduced_motion?: boolean;
          specialties?: string;
          status?: string;
          status_changed_at?: string | null;
          status_reason?: string;
          university?: string;
          university_id?: string | null;
        };
        Update: {
          academic_year?: string;
          avatar_url?: string;
          created_at?: string;
          display_name?: string;
          email?: string;
          email_notifications?: boolean;
          id?: string;
          interests?: string;
          large_text?: boolean;
          last_login_at?: string | null;
          learning_preferences?: string;
          preferred_language?: string;
          reduced_motion?: boolean;
          specialties?: string;
          status?: string;
          status_changed_at?: string | null;
          status_reason?: string;
          university?: string;
          university_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      role_history: {
        Row: {
          actor_id: string | null;
          change: string;
          created_at: string;
          id: string;
          reason: string;
          role: Database["public"]["Enums"]["app_role"];
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          change: string;
          created_at?: string;
          id?: string;
          reason?: string;
          role: Database["public"]["Enums"]["app_role"];
          source?: string;
          user_id: string;
        };
        Update: {
          actor_id?: string | null;
          change?: string;
          created_at?: string;
          id?: string;
          reason?: string;
          role?: Database["public"]["Enums"]["app_role"];
          source?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      role_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          email: string;
          email_sent_at: string | null;
          expires_at: string;
          id: string;
          invited_by: string | null;
          note: string;
          revoked_at: string | null;
          role: Database["public"]["Enums"]["app_role"];
          university_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email: string;
          email_sent_at?: string | null;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          note?: string;
          revoked_at?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          university_id?: string | null;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email?: string;
          email_sent_at?: string | null;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          note?: string;
          revoked_at?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          university_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "role_invitations_university_id_fkey";
            columns: ["university_id"];
            isOneToOne: false;
            referencedRelation: "universities";
            referencedColumns: ["id"];
          },
        ];
      };
      student_feedback: {
        Row: {
          body: string;
          created_at: string;
          doctor_id: string;
          encounter_id: string | null;
          id: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          doctor_id: string;
          encounter_id?: string | null;
          id?: string;
          student_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          doctor_id?: string;
          encounter_id?: string | null;
          id?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_feedback_encounter_id_fkey";
            columns: ["encounter_id"];
            isOneToOne: false;
            referencedRelation: "encounters";
            referencedColumns: ["id"];
          },
        ];
      };
      universities: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          join_code: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          join_code?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          join_code?: string;
          name?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_clinician: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      match_case_vectors: {
        Args: { case_ids: string[]; query: string };
        Returns: {
          case_id: string;
          similarity: number;
        }[];
      };
      my_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_university: { Args: Record<PropertyKey, never>; Returns: string };
      save_clinical_case: {
        Args: { as_ai: boolean; case_uuid: string; payload: Json };
        Returns: string;
      };
      transition_clinical_case: {
        Args: {
          action: string;
          case_uuid: string;
          expected_version: number;
          note: string;
        };
        Returns: string;
      };
      visible_student_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
    };
    Enums: {
      app_role: "student" | "doctor" | "admin" | "super_admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "doctor", "admin", "super_admin"],
    },
  },
} as const;
