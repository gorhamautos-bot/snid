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
      access_restrictions: {
        Row: {
          created_at: string
          created_by: string
          created_by_name: string
          ends_at: string | null
          id: string
          reason: string
          restriction_type: string
          revoked_at: string | null
          revoked_by: string | null
          starts_at: string
          target_user_id: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          created_by_name: string
          ends_at?: string | null
          id?: string
          reason: string
          restriction_type: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
          target_user_id: string
          value?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          created_by_name?: string
          ends_at?: string | null
          id?: string
          reason?: string
          restriction_type?: string
          revoked_at?: string | null
          revoked_by?: string | null
          starts_at?: string
          target_user_id?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "access_restrictions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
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
        ComputedFields: never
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
            foreignKeyName: "family_relationships_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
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
          {
            foreignKeyName: "family_relationships_related_person_id_fkey"
            columns: ["related_person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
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
        ComputedFields: never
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
          {
            foreignKeyName: "file_deletion_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      org_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          department: string
          employee_id: string
          manager_id: string | null
          schedule: Json | null
          supervisor_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department: string
          employee_id: string
          manager_id?: string | null
          schedule?: Json | null
          supervisor_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string
          employee_id?: string
          manager_id?: string | null
          schedule?: Json | null
          supervisor_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_assignments_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_assignments_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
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
          marital_status: string | null
          middle_name: string | null
          military_status: string | null
          national_id: string | null
          national_id_expiry_date: string | null
          national_id_issued_date: string | null
          nationality: string | null
          notes: string | null
          person_status: string
          phone: string | null
          photo_path: string | null
          state: string | null
          updated_at: string
          wanted_level: number | null
          zip_code: string | null
        }
        ComputedFields: never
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
          marital_status?: string | null
          middle_name?: string | null
          military_status?: string | null
          national_id?: string | null
          national_id_expiry_date?: string | null
          national_id_issued_date?: string | null
          nationality?: string | null
          notes?: string | null
          person_status?: string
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
          marital_status?: string | null
          middle_name?: string | null
          military_status?: string | null
          national_id?: string | null
          national_id_expiry_date?: string | null
          national_id_issued_date?: string | null
          nationality?: string | null
          notes?: string | null
          person_status?: string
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
          replaced_at: string | null
        }
        ComputedFields: never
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
          replaced_at?: string | null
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
          replaced_at?: string | null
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
          {
            foreignKeyName: "person_files_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      police_reports: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          incident_date: string
          location: string | null
          officer_name: string | null
          person_id: string
          person_role: string
          report_number: string
          report_type: string
          status: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          incident_date?: string
          location?: string | null
          officer_name?: string | null
          person_id: string
          person_role?: string
          report_number?: string
          report_type: string
          status?: string
          summary: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          incident_date?: string
          location?: string | null
          officer_name?: string | null
          person_id?: string
          person_role?: string
          report_number?: string
          report_type?: string
          status?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "police_reports_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "police_reports_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "police_reports_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      police_warnings: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          issued_date: string
          location: string | null
          officer_name: string | null
          person_id: string
          summary: string
          warning_number: string
          warning_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          issued_date?: string
          location?: string | null
          officer_name?: string | null
          person_id: string
          summary: string
          warning_number?: string
          warning_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          issued_date?: string
          location?: string | null
          officer_name?: string | null
          person_id?: string
          summary?: string
          warning_number?: string
          warning_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "police_warnings_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "police_warnings_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "police_warnings_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      profile_change_requests: {
        Row: {
          before_values: NonNullable<Json>
          id: string
          person_id: string
          person_name: string
          proposed_values: NonNullable<Json>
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
        ComputedFields: never
        Insert: {
          before_values: NonNullable<Json>
          id?: string
          person_id: string
          person_name: string
          proposed_values: NonNullable<Json>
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
          before_values?: NonNullable<Json>
          id?: string
          person_id?: string
          person_name?: string
          proposed_values?: NonNullable<Json>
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
          badge_number: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          badge_number?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
        }
        Update: {
          badge_number?: string | null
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
        ComputedFields: never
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
      ticket_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          payment_date: string
          person_id: string
          recorded_by: string
          reference: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          payment_date?: string
          person_id: string
          recorded_by?: string
          reference: string
          ticket_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          payment_date?: string
          person_id?: string
          recorded_by?: string
          reference?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_payments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_payments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_payments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
          {
            foreignKeyName: "ticket_payments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "traffic_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_retention_events: {
        Row: {
          actor_id: string | null
          event_type: string
          id: string
          occurred_at: string
          person_id: string
          ticket_id: string
          ticket_number: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          person_id: string
          ticket_id: string
          ticket_number: string
        }
        Update: {
          actor_id?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          person_id?: string
          ticket_id?: string
          ticket_number?: string
        }
        Relationships: []
      }
      ticket_templates: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          fine_amount: number
          id: string
          location: string
          name: string
          notes: string
          violation: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string
          fine_amount: number
          id?: string
          location?: string
          name: string
          notes?: string
          violation: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          fine_amount?: number
          id?: string
          location?: string
          name?: string
          notes?: string
          violation?: string
        }
        Relationships: []
      }
      traffic_tickets: {
        Row: {
          assigned_officer_id: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          enhancement: string | null
          fine_amount: number | null
          id: string
          location: string | null
          notes: string | null
          officer_badge: string | null
          officer_name: string | null
          person_id: string
          plate_number: string | null
          recorded_speed: number | null
          registration_number: string | null
          removed_at: string | null
          restored_at: string | null
          speed_limit: number | null
          status: string
          ticket_number: string
          violation: string
          violation_date: string
          violation_time: string | null
          violations: Json | null
        }
        ComputedFields: never
        Insert: {
          assigned_officer_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          enhancement?: string | null
          fine_amount?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          officer_badge?: string | null
          officer_name?: string | null
          person_id: string
          plate_number?: string | null
          recorded_speed?: number | null
          registration_number?: string | null
          removed_at?: string | null
          restored_at?: string | null
          speed_limit?: number | null
          status?: string
          ticket_number: string
          violation: string
          violation_date?: string
          violation_time?: string | null
          violations?: Json | null
        }
        Update: {
          assigned_officer_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          enhancement?: string | null
          fine_amount?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          officer_badge?: string | null
          officer_name?: string | null
          person_id?: string
          plate_number?: string | null
          recorded_speed?: number | null
          registration_number?: string | null
          removed_at?: string | null
          restored_at?: string | null
          speed_limit?: number | null
          status?: string
          ticket_number?: string
          violation?: string
          violation_date?: string
          violation_time?: string | null
          violations?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "traffic_tickets_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traffic_tickets_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traffic_tickets_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
          registration_number: string | null
          year: string | null
        }
        ComputedFields: never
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
          registration_number?: string | null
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
          registration_number?: string | null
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
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      wanted_posters: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_public: boolean
          issuing_department: string
          last_verified_at: string | null
          person_id: string
          poster_number: string
          published_at: string | null
          status: string
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_public?: boolean
          issuing_department?: string
          last_verified_at?: string | null
          person_id: string
          poster_number: string
          published_at?: string | null
          status?: string
          summary: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_public?: boolean
          issuing_department?: string
          last_verified_at?: string | null
          person_id?: string
          poster_number?: string
          published_at?: string | null
          status?: string
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wanted_posters_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wanted_posters_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wanted_posters_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_directory_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wanted_posters_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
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
        ComputedFields: never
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
          {
            foreignKeyName: "criminal_records_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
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
        ComputedFields: never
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
        ComputedFields: never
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
          {
            foreignKeyName: "vehicles_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "public_wanted_posters"
            referencedColumns: ["person_id"]
          },
        ]
      }
      public_wanted_posters: {
        Row: {
          birth_year: number | null
          case_numbers: string[] | null
          case_statuses: string[] | null
          category: string | null
          city: string | null
          first_name: string | null
          full_name: string | null
          id: string | null
          issuing_department: string | null
          last_name: string | null
          last_verified_at: string | null
          middle_name: string | null
          offenses: string[] | null
          person_id: string | null
          photo_path: string | null
          plate_numbers: string[] | null
          poster_number: string | null
          published_at: string | null
          summary: string | null
          wanted_level: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      active_privilege_restrictions: {
        Args: { _user_id: string }
        Returns: string[]
      }
      apply_access_restriction: {
        Args: {
          _ends_at: string
          _reason: string
          _starts_at: string
          _target: string
          _type: string
          _value: string
        }
        Returns: string
      }
      assign_team_member: {
        Args: {
          _department: string
          _employee_id: string
          _manager: string
          _schedule: Json
          _supervisor: string
          _target: string
        }
        Returns: undefined
      }
      can_delete_records: { Args: { _user_id: string }; Returns: boolean }
      can_manage_user: {
        Args: { _actor: string; _target: string }
        Returns: boolean
      }
      can_process_tickets: { Args: { _user_id: string }; Returns: boolean }
      claim_first_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_expired_traffic_tickets: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      grant_staff_access: { Args: { _target: string }; Returns: undefined }
      has_active_privilege_restriction: {
        Args: { _privilege: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_page_restricted: {
        Args: { _path: string; _user_id: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      is_user_suspended: { Args: { _user_id: string }; Returns: boolean }
      record_ticket_payment: {
        Args: {
          _amount: number
          _payment_date: string
          _person_id: string
          _reference: string
          _ticket_id: string
        }
        Returns: string
      }
      restore_traffic_ticket: { Args: { _ticket_id: string }; Returns: string }
      revoke_access_restriction: { Args: { _id: string }; Returns: undefined }
      revoke_staff_access: { Args: { _target: string }; Returns: undefined }
      staff_role: { Args: { _user_id: string }; Returns: string }
      ticket_officer_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user" | "manager" | "supervisor"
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
      app_role: ["admin", "user", "manager", "supervisor"],
    },
  },
} as const
