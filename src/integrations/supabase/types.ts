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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      case_status_history: {
        Row: {
          created_at: string
          criminal_record_id: string
          entry_type: string
          id: string
          notes: string | null
          sentence: string | null
          status: string | null
          status_date: string | null
        }
        Insert: {
          created_at?: string
          criminal_record_id: string
          entry_type?: string
          id?: string
          notes?: string | null
          sentence?: string | null
          status?: string | null
          status_date?: string | null
        }
        Update: {
          created_at?: string
          criminal_record_id?: string
          entry_type?: string
          id?: string
          notes?: string | null
          sentence?: string | null
          status?: string | null
          status_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "case_status_history_criminal_record_id_fkey"
            columns: ["criminal_record_id"]
            isOneToOne: false
            referencedRelation: "criminal_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_status_history_criminal_record_id_fkey"
            columns: ["criminal_record_id"]
            isOneToOne: false
            referencedRelation: "public_directory_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      courts: {
        Row: {
          case_prefix: string
          created_at: string
          id: string
          jurisdiction: string
          name: string
        }
        Insert: {
          case_prefix: string
          created_at?: string
          id?: string
          jurisdiction: string
          name: string
        }
        Update: {
          case_prefix?: string
          created_at?: string
          id?: string
          jurisdiction?: string
          name?: string
        }
        Relationships: []
      }
      criminal_records: {
        Row: {
          case_number: string | null
          closed_at: string | null
          closure_reason: string | null
          created_at: string
          created_by: string | null
          id: string
          jurisdiction: string | null
          legacy_case_number: string | null
          notes: string | null
          offense: string
          offense_date: string | null
          person_id: string
          sentence: string | null
          status: string | null
        }
        Insert: {
          case_number?: string | null
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jurisdiction?: string | null
          legacy_case_number?: string | null
          notes?: string | null
          offense: string
          offense_date?: string | null
          person_id: string
          sentence?: string | null
          status?: string | null
        }
        Update: {
          case_number?: string | null
          closed_at?: string | null
          closure_reason?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          jurisdiction?: string | null
          legacy_case_number?: string | null
          notes?: string | null
          offense?: string
          offense_date?: string | null
          person_id?: string
          sentence?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
      family_relationships: {
        Row: {
          created_at: string
          divorce_date: string | null
          id: string
          marriage_date: string | null
          person_id: string
          related_person_id: string
          relationship: string
        }
        Insert: {
          created_at?: string
          divorce_date?: string | null
          id?: string
          marriage_date?: string | null
          person_id: string
          related_person_id: string
          relationship: string
        }
        Update: {
          created_at?: string
          divorce_date?: string | null
          id?: string
          marriage_date?: string | null
          person_id?: string
          related_person_id?: string
          relationship?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_relationships_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_relationships_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_relationships_related_person_id_fkey"
            columns: ["related_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_relationships_related_person_id_fkey"
            columns: ["related_person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
      file_deletion_requests: {
        Row: {
          file_id: string
          file_name: string
          file_path: string
          id: string
          person_id: string
          reason: string
          requested_at: string
          requested_by: string
          requester_name: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_name: string | null
          status: string
        }
        Insert: {
          file_id: string
          file_name: string
          file_path: string
          id?: string
          person_id: string
          reason?: string
          requested_at?: string
          requested_by?: string
          requester_name?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_name?: string | null
          status?: string
        }
        Update: {
          file_id?: string
          file_name?: string
          file_path?: string
          id?: string
          person_id?: string
          reason?: string
          requested_at?: string
          requested_by?: string
          requester_name?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_name?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_deletion_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_deletion_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          address: string | null
          apartment_number: string | null
          city: string | null
          country: string | null
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          date_of_death: string | null
          driver_license_expiry_date: string | null
          driver_license_issued_date: string | null
          driver_license_number: string | null
          email: string | null
          first_name: string | null
          full_name: string
          gender: string | null
          house_number: string | null
          id: string
          last_name: string | null
          middle_name: string | null
          national_id: string | null
          national_id_expiry_date: string | null
          national_id_issued_date: string | null
          nationality: string | null
          notes: string | null
          phone: string | null
          photo_path: string | null
          state: string | null
          updated_at: string
          wanted_level: number | null
          zip_code: string | null
        }
        Insert: {
          address?: string | null
          apartment_number?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          date_of_death?: string | null
          driver_license_expiry_date?: string | null
          driver_license_issued_date?: string | null
          driver_license_number?: string | null
          email?: string | null
          first_name?: string | null
          full_name: string
          gender?: string | null
          house_number?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          national_id?: string | null
          national_id_expiry_date?: string | null
          national_id_issued_date?: string | null
          nationality?: string | null
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          state?: string | null
          updated_at?: string
          wanted_level?: number | null
          zip_code?: string | null
        }
        Update: {
          address?: string | null
          apartment_number?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          date_of_death?: string | null
          driver_license_expiry_date?: string | null
          driver_license_issued_date?: string | null
          driver_license_number?: string | null
          email?: string | null
          first_name?: string | null
          full_name?: string
          gender?: string | null
          house_number?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          national_id?: string | null
          national_id_expiry_date?: string | null
          national_id_issued_date?: string | null
          nationality?: string | null
          notes?: string | null
          phone?: string | null
          photo_path?: string | null
          state?: string | null
          updated_at?: string
          wanted_level?: number | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "people_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      person_files: {
        Row: {
          case_status: string | null
          created_at: string
          created_by: string | null
          criminal_record_id: string | null
          document_date: string | null
          document_type: string | null
          expiry_date: string | null
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          person_id: string
        }
        Insert: {
          case_status?: string | null
          created_at?: string
          created_by?: string | null
          criminal_record_id?: string | null
          document_date?: string | null
          document_type?: string | null
          expiry_date?: string | null
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          person_id: string
        }
        Update: {
          case_status?: string | null
          created_at?: string
          created_by?: string | null
          criminal_record_id?: string | null
          document_date?: string | null
          document_type?: string | null
          expiry_date?: string | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_files_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_files_criminal_record_id_fkey"
            columns: ["criminal_record_id"]
            isOneToOne: false
            referencedRelation: "criminal_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_files_criminal_record_id_fkey"
            columns: ["criminal_record_id"]
            isOneToOne: false
            referencedRelation: "public_directory_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_files_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_files_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_change_requests: {
        Row: {
          before_values: Json
          id: string
          person_id: string
          person_name: string
          proposed_values: Json
          reason: string
          record_id: string
          requested_at: string
          requested_by: string
          requester_name: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_name: string | null
          status: string
          target_table: string
        }
        Insert: {
          before_values: Json
          id?: string
          person_id: string
          person_name: string
          proposed_values: Json
          reason: string
          record_id: string
          requested_at?: string
          requested_by?: string
          requester_name: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_name?: string | null
          status?: string
          target_table: string
        }
        Update: {
          before_values?: Json
          id?: string
          person_id?: string
          person_name?: string
          proposed_values?: Json
          reason?: string
          record_id?: string
          requested_at?: string
          requested_by?: string
          requester_name?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_name?: string | null
          status?: string
          target_table?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      record_change_history: {
        Row: {
          action: string
          after_values: Json | null
          before_values: Json | null
          changed_at: string
          changed_by: string | null
          changed_by_name: string
          criminal_record_id: string | null
          id: string
          person_id: string | null
          record_id: string
          table_name: string
        }
        Insert: {
          action: string
          after_values?: Json | null
          before_values?: Json | null
          changed_at?: string
          changed_by?: string | null
          changed_by_name: string
          criminal_record_id?: string | null
          id?: string
          person_id?: string | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          after_values?: Json | null
          before_values?: Json | null
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string
          criminal_record_id?: string | null
          id?: string
          person_id?: string | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          case_number: string | null
          color: string | null
          created_at: string
          id: string
          insurance: string | null
          jurisdiction: string | null
          make: string | null
          model: string | null
          person_id: string
          plate_expiry_date: string | null
          plate_number: string | null
          plate_renew_date: string | null
          year: string | null
        }
        Insert: {
          case_number?: string | null
          color?: string | null
          created_at?: string
          id?: string
          insurance?: string | null
          jurisdiction?: string | null
          make?: string | null
          model?: string | null
          person_id: string
          plate_expiry_date?: string | null
          plate_number?: string | null
          plate_renew_date?: string | null
          year?: string | null
        }
        Update: {
          case_number?: string | null
          color?: string | null
          created_at?: string
          id?: string
          insurance?: string | null
          jurisdiction?: string | null
          make?: string | null
          model?: string | null
          person_id?: string
          plate_expiry_date?: string | null
          plate_number?: string | null
          plate_renew_date?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_directory_cases: {
        Row: {
          case_number: string | null
          id: string | null
          jurisdiction: string | null
          offense: string | null
          offense_date: string | null
          person_id: string | null
          person_name: string | null
          status: string | null
          wanted_level: number | null
        }
        Relationships: [
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
      public_directory_people: {
        Row: {
          city: string | null
          first_name: string | null
          full_name: string | null
          id: string | null
          last_name: string | null
          middle_name: string | null
          photo_path: string | null
          wanted_level: number | null
        }
        Insert: {
          city?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string | null
          last_name?: string | null
          middle_name?: string | null
          photo_path?: string | null
          wanted_level?: number | null
        }
        Update: {
          city?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string | null
          last_name?: string | null
          middle_name?: string | null
          photo_path?: string | null
          wanted_level?: number | null
        }
        Relationships: []
      }
      public_directory_vehicles: {
        Row: {
          color: string | null
          id: string | null
          make: string | null
          model: string | null
          person_id: string | null
          person_name: string | null
          photo_path: string | null
          plate_number: string | null
          wanted_level: number | null
          year: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      can_delete_records: { Args: { _user_id: string }; Returns: boolean }
      claim_first_admin: { Args: never; Returns: undefined }
      grant_staff_access: { Args: { _target: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      request_file_deletion:
        | { Args: { _file_id: string }; Returns: string }
        | { Args: { _file_id: string; _reason: string }; Returns: string }
      review_file_deletion:
        | { Args: { _approve: boolean; _request_id: string }; Returns: string }
        | {
            Args: { _approve: boolean; _note: string; _request_id: string }
            Returns: string
          }
      review_profile_change: {
        Args: { _approve: boolean; _note?: string; _request_id: string }
        Returns: undefined
      }
      revoke_staff_access: { Args: { _target: string }; Returns: undefined }
      submit_profile_change: {
        Args: {
          _reason: string
          _record_id: string
          _target_table: string
          _values: Json
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user" | "manager"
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
      app_role: ["admin", "user", "manager"],
    },
  },
} as const
