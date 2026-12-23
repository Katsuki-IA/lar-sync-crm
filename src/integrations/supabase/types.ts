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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agendamento: {
        Row: {
          day: string | null
          deleted_at: string | null
          id: number
          id_empreendimento: number
          id_empresa: number
          id_lead: number | null
          time: string | null
        }
        ComputedFields: never
        Insert: {
          day?: string | null
          deleted_at?: string | null
          id?: number
          id_empreendimento: number
          id_empresa: number
          id_lead?: number | null
          time?: string | null
        }
        Update: {
          day?: string | null
          deleted_at?: string | null
          id?: number
          id_empreendimento?: number
          id_empresa?: number
          id_lead?: number | null
          time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agendamento_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamento_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamento_id_lead_fkey"
            columns: ["id_lead"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_cost_execution_queue: {
        Row: {
          attempts: number
          collected_at: string | null
          created_at: string
          execution_id: string
          last_error: string | null
          lease_until: string | null
          started_at: string
          status: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          collected_at?: string | null
          created_at?: string
          execution_id: string
          last_error?: string | null
          lease_until?: string | null
          started_at: string
          status?: string
          workflow_id: string
        }
        Update: {
          attempts?: number
          collected_at?: string | null
          created_at?: string
          execution_id?: string
          last_error?: string | null
          lease_until?: string | null
          started_at?: string
          status?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_cost_execution_queue_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "ai_cost_sources"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      ai_cost_rates: {
        Row: {
          cached_usd_per_million: number
          input_usd_per_million: number
          model: string
          notes: string
          output_usd_per_million: number
          provider: string
          source_url: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          cached_usd_per_million: number
          input_usd_per_million: number
          model: string
          notes?: string
          output_usd_per_million: number
          provider: string
          source_url: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          cached_usd_per_million?: number
          input_usd_per_million?: number
          model?: string
          notes?: string
          output_usd_per_million?: number
          provider?: string
          source_url?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      ai_cost_sources: {
        Row: {
          enabled: boolean
          environment: string
          last_scan_at: string | null
          name: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          environment?: string
          last_scan_at?: string | null
          name: string
          workflow_id: string
        }
        Update: {
          enabled?: boolean
          environment?: string
          last_scan_at?: string | null
          name?: string
          workflow_id?: string
        }
        Relationships: []
      }
      ai_provider_cost_periods: {
        Row: {
          amount_usd: number
          imported_at: string
          period_end: string
          period_start: string
          provider: string
          scope: string
          source_file: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          imported_at?: string
          period_end: string
          period_start: string
          provider: string
          scope: string
          source_file: string
        }
        Update: {
          amount_usd?: number
          imported_at?: string
          period_end?: string
          period_start?: string
          provider?: string
          scope?: string
          source_file?: string
        }
        Relationships: []
      }
      ai_usage_events: {
        Row: {
          attribution_status: string
          cached_tokens: number | null
          collected_at: string
          event_key: string
          execution_id: string
          id_empresa: number | null
          input_tokens: number | null
          model: string | null
          model_source: string
          node_id: string
          node_name: string
          occurred_at: string
          operation: string
          output_tokens: number | null
          provider: string
          request_id: string | null
          run_index: number
          usage_status: string
          workflow_id: string
        }
        ComputedFields: never
        Insert: {
          attribution_status: string
          cached_tokens?: number | null
          collected_at?: string
          event_key: string
          execution_id: string
          id_empresa?: number | null
          input_tokens?: number | null
          model?: string | null
          model_source: string
          node_id: string
          node_name: string
          occurred_at: string
          operation: string
          output_tokens?: number | null
          provider: string
          request_id?: string | null
          run_index: number
          usage_status: string
          workflow_id: string
        }
        Update: {
          attribution_status?: string
          cached_tokens?: number | null
          collected_at?: string
          event_key?: string
          execution_id?: string
          id_empresa?: number | null
          input_tokens?: number | null
          model?: string | null
          model_source?: string
          node_id?: string
          node_name?: string
          occurred_at?: string
          operation?: string
          output_tokens?: number | null
          provider?: string
          request_id?: string | null
          run_index?: number
          usage_status?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "ai_cost_execution_queue"
            referencedColumns: ["execution_id"]
          },
          {
            foreignKeyName: "ai_usage_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_events_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "ai_cost_sources"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      blocked_numbers: {
        Row: {
          created_at: string
          id: number
          id_empresa: number | null
          motivo_bloqueio: string | null
          numero: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          id_empresa?: number | null
          motivo_bloqueio?: string | null
          numero?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          id_empresa?: number | null
          motivo_bloqueio?: string | null
          numero?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_numbers_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      c2s_tags: {
        Row: {
          atendimento: string | null
          bloqueio_ia: string | null
          created_at: string
          desqualificado: string | null
          followup: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number | null
          perdido: string | null
          qualificado: string | null
          respondeu: string | null
          valores: string | null
          visita: string | null
        }
        ComputedFields: never
        Insert: {
          atendimento?: string | null
          bloqueio_ia?: string | null
          created_at?: string
          desqualificado?: string | null
          followup?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          perdido?: string | null
          qualificado?: string | null
          respondeu?: string | null
          valores?: string | null
          visita?: string | null
        }
        Update: {
          atendimento?: string | null
          bloqueio_ia?: string | null
          created_at?: string
          desqualificado?: string | null
          followup?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          perdido?: string | null
          qualificado?: string | null
          respondeu?: string | null
          valores?: string | null
          visita?: string | null
        }
        Relationships: []
      }
      credentials: {
        Row: {
          c2s_crm_token: string | null
          c2s_crm_url: string | null
          climbe_crm_token: string | null
          climbe_crm_url: string | null
          cv_crm_email: string | null
          cv_crm_token: string | null
          cv_crm_url: string | null
          default_crm: string | null
          facilita_crm_api: string | null
          facilita_crm_instance: string | null
          facilita_crm_token: string | null
          facilita_crm_url: string | null
          id: number
          id_empresa: number
          loft_corretor_id: number | null
          loft_crm_token: string | null
          loft_crm_url: string | null
          maestro_crm_token: string | null
          maestro_crm_url: string | null
          pipeline_id: string | null
          rd_client_id: string | null
          rd_client_secret: string | null
          rd_crm_access_token: string | null
          rd_hub_access_token: string | null
          rd_hub_client_id: string | null
          rd_hub_client_secret: string | null
          rd_hub_refresh_token: string | null
          rd_hub_token_expires_at: string | null
          rd_refresh_token: string | null
          rd_user_id: string | null
          updated_at: string | null
          waba_id: string | null
          whatsapp_access_token: string | null
          whatsapp_auth_token: string | null
          whatsapp_business_id: string | null
        }
        ComputedFields: never
        Insert: {
          c2s_crm_token?: string | null
          c2s_crm_url?: string | null
          climbe_crm_token?: string | null
          climbe_crm_url?: string | null
          cv_crm_email?: string | null
          cv_crm_token?: string | null
          cv_crm_url?: string | null
          default_crm?: string | null
          facilita_crm_api?: string | null
          facilita_crm_instance?: string | null
          facilita_crm_token?: string | null
          facilita_crm_url?: string | null
          id?: number
          id_empresa: number
          loft_corretor_id?: number | null
          loft_crm_token?: string | null
          loft_crm_url?: string | null
          maestro_crm_token?: string | null
          maestro_crm_url?: string | null
          pipeline_id?: string | null
          rd_client_id?: string | null
          rd_client_secret?: string | null
          rd_crm_access_token?: string | null
          rd_hub_access_token?: string | null
          rd_hub_client_id?: string | null
          rd_hub_client_secret?: string | null
          rd_hub_refresh_token?: string | null
          rd_hub_token_expires_at?: string | null
          rd_refresh_token?: string | null
          rd_user_id?: string | null
          updated_at?: string | null
          waba_id?: string | null
          whatsapp_access_token?: string | null
          whatsapp_auth_token?: string | null
          whatsapp_business_id?: string | null
        }
        Update: {
          c2s_crm_token?: string | null
          c2s_crm_url?: string | null
          climbe_crm_token?: string | null
          climbe_crm_url?: string | null
          cv_crm_email?: string | null
          cv_crm_token?: string | null
          cv_crm_url?: string | null
          default_crm?: string | null
          facilita_crm_api?: string | null
          facilita_crm_instance?: string | null
          facilita_crm_token?: string | null
          facilita_crm_url?: string | null
          id?: number
          id_empresa?: number
          loft_corretor_id?: number | null
          loft_crm_token?: string | null
          loft_crm_url?: string | null
          maestro_crm_token?: string | null
          maestro_crm_url?: string | null
          pipeline_id?: string | null
          rd_client_id?: string | null
          rd_client_secret?: string | null
          rd_crm_access_token?: string | null
          rd_hub_access_token?: string | null
          rd_hub_client_id?: string | null
          rd_hub_client_secret?: string | null
          rd_hub_refresh_token?: string | null
          rd_hub_token_expires_at?: string | null
          rd_refresh_token?: string | null
          rd_user_id?: string | null
          updated_at?: string | null
          waba_id?: string | null
          whatsapp_access_token?: string | null
          whatsapp_auth_token?: string | null
          whatsapp_business_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credentials_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_analyst_connector_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          crm_user_id: string
          expires_at: string | null
          id: string
          nome: string
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          crm_user_id: string
          expires_at?: string | null
          id?: string
          nome?: string
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          crm_user_id?: string
          expires_at?: string | null
          id?: string
          nome?: string
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_analyst_connector_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_analyst_connector_tokens_crm_user_id_fkey"
            columns: ["crm_user_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_commercial_tags: {
        Row: {
          ativo: boolean
          cor: string
          descricao: string
          id: number
          id_empresa: number
          nome: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor: string
          descricao?: string
          id?: never
          id_empresa: number
          nome: string
          revision?: number
        }
        Update: {
          ativo?: boolean
          cor?: string
          descricao?: string
          id?: never
          id_empresa?: number
          nome?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_commercial_tags_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_conversation_classifications: {
        Row: {
          ai_count: number
          classified_at: string
          cliente_respondeu: boolean
          created_at: string
          human_count: number
          id: string
          id_empreendimento: number | null
          id_empresa: number
          lead_desqualificado: boolean
          lead_id: number
          message_count: number
          model: string | null
          motivos: string[]
          nao_respondeu_mais: boolean
          qualificado: boolean
          raw_response: Json | null
          resumo: string | null
          temperatura: string
          updated_at: string
          visita_agendada: boolean
        }
        ComputedFields: never
        Insert: {
          ai_count?: number
          classified_at?: string
          cliente_respondeu?: boolean
          created_at?: string
          human_count?: number
          id?: string
          id_empreendimento?: number | null
          id_empresa: number
          lead_desqualificado?: boolean
          lead_id: number
          message_count?: number
          model?: string | null
          motivos?: string[]
          nao_respondeu_mais?: boolean
          qualificado?: boolean
          raw_response?: Json | null
          resumo?: string | null
          temperatura?: string
          updated_at?: string
          visita_agendada?: boolean
        }
        Update: {
          ai_count?: number
          classified_at?: string
          cliente_respondeu?: boolean
          created_at?: string
          human_count?: number
          id?: string
          id_empreendimento?: number | null
          id_empresa?: number
          lead_desqualificado?: boolean
          lead_id?: number
          message_count?: number
          model?: string | null
          motivos?: string[]
          nao_respondeu_mais?: boolean
          qualificado?: boolean
          raw_response?: Json | null
          resumo?: string | null
          temperatura?: string
          updated_at?: string
          visita_agendada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "crm_conversation_classifications_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_conversation_classifications_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_conversation_classifications_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_empreendimento_atendimento: {
        Row: {
          atendimento_ativo: boolean
          created_at: string
          id: number
          id_empreendimento: number
          id_empresa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          atendimento_ativo?: boolean
          created_at?: string
          id?: number
          id_empreendimento: number
          id_empresa: number
          updated_at?: string
        }
        Update: {
          atendimento_ativo?: boolean
          created_at?: string
          id?: number
          id_empreendimento?: number
          id_empresa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_empreendimento_atendimento_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_empreendimento_atendimento_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_external_crm_connections: {
        Row: {
          access_token: string | null
          account_id: string | null
          account_name: string | null
          active: boolean
          connected_at: string | null
          created_at: string
          id: string
          id_empresa: number
          last_error: string | null
          provider: string
          provider_label: string
          refresh_token: string | null
          settings: NonNullable<Json>
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          account_id?: string | null
          account_name?: string | null
          active?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          id_empresa: number
          last_error?: string | null
          provider: string
          provider_label: string
          refresh_token?: string | null
          settings?: NonNullable<Json>
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string | null
          account_id?: string | null
          account_name?: string | null
          active?: boolean
          connected_at?: string | null
          created_at?: string
          id?: string
          id_empresa?: number
          last_error?: string | null
          provider?: string
          provider_label?: string
          refresh_token?: string | null
          settings?: NonNullable<Json>
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_external_crm_connections_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_external_crm_send_logs: {
        Row: {
          connection_id: string | null
          created_at: string
          error_message: string | null
          external_id: string | null
          id: string
          id_empresa: number
          lead_id: number | null
          provider: string
          request_payload: Json | null
          response_payload: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          id_empresa: number
          lead_id?: number | null
          provider: string
          request_payload?: Json | null
          response_payload?: Json | null
          status?: string
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          error_message?: string | null
          external_id?: string | null
          id?: string
          id_empresa?: number
          lead_id?: number | null
          provider?: string
          request_payload?: Json | null
          response_payload?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_external_crm_send_logs_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_external_crm_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_external_crm_send_logs_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_external_crm_send_logs_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_external_dispatch_queue: {
        Row: {
          attempts: number
          created_at: string
          crm_lead_id: number
          id: string
          id_empresa: number
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          payload: NonNullable<Json>
          processed_at: string | null
          scheduled_at: string
          status: string
          trigger_reference: string | null
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          crm_lead_id: number
          id?: string
          id_empresa: number
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          payload?: NonNullable<Json>
          processed_at?: string | null
          scheduled_at: string
          status?: string
          trigger_reference?: string | null
          trigger_type?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          crm_lead_id?: number
          id?: string
          id_empresa?: number
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          payload?: NonNullable<Json>
          processed_at?: string | null
          scheduled_at?: string
          status?: string
          trigger_reference?: string | null
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_external_dispatch_queue_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_external_dispatch_queue_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_funnels: {
        Row: {
          ativo: boolean
          created_at: string
          global_funnel_id: number | null
          hub_revision: number
          id: number
          id_empresa: number
          is_default: boolean
          module: string
          nome: string
          ordem: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          global_funnel_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa: number
          is_default?: boolean
          module?: string
          nome: string
          ordem?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          global_funnel_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa?: number
          is_default?: boolean
          module?: string
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_funnels_global_funnel_id_fkey"
            columns: ["global_funnel_id"]
            isOneToOne: false
            referencedRelation: "crm_global_funnel"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_global_custom_fields: {
        Row: {
          ativo: boolean
          created_at: string
          id: number
          nome: string
          obrigatorio: boolean
          opcoes: string[]
          ordem: number
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: number
          nome: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: number
          nome?: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_global_funnel: {
        Row: {
          id: number
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          nome: string
          updated_at?: string
        }
        Update: {
          id?: number
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_global_stages: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          id: number
          nome: string
          ordem: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: number
          nome: string
          ordem: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: number
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_global_tags: {
        Row: {
          cor: string
          created_at: string
          id: number
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cor?: string
          created_at?: string
          id?: number
          nome: string
          updated_at?: string
        }
        Update: {
          cor?: string
          created_at?: string
          id?: number
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      crm_kommo_project_settings: {
        Row: {
          account_id: number | null
          account_url: string
          auto_create_options: boolean
          enabled: boolean
          field_id: number | null
          field_name: string
          id_empresa: number
          last_error: string | null
          lock_token: string | null
          lock_until: string | null
          mappings: NonNullable<Json>
          next_run_at: string
          sync_interest: boolean
          unknown_enum_id: number | null
          unknown_policy: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: number | null
          account_url: string
          auto_create_options?: boolean
          enabled?: boolean
          field_id?: number | null
          field_name?: string
          id_empresa: number
          last_error?: string | null
          lock_token?: string | null
          lock_until?: string | null
          mappings?: NonNullable<Json>
          next_run_at?: string
          sync_interest?: boolean
          unknown_enum_id?: number | null
          unknown_policy?: string
          updated_at?: string
        }
        Update: {
          account_id?: number | null
          account_url?: string
          auto_create_options?: boolean
          enabled?: boolean
          field_id?: number | null
          field_name?: string
          id_empresa?: number
          last_error?: string | null
          lock_token?: string | null
          lock_until?: string | null
          mappings?: NonNullable<Json>
          next_run_at?: string
          sync_interest?: boolean
          unknown_enum_id?: number | null
          unknown_policy?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_kommo_project_settings_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_kommo_project_sync: {
        Row: {
          account_url: string
          external_id: number
          field_id: number
          id_empresa: number
          last_enum_id: number | null
          last_error: string | null
          lead_id: number
          next_check_at: string
          status: string
          tracked: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_url: string
          external_id: number
          field_id: number
          id_empresa: number
          last_enum_id?: number | null
          last_error?: string | null
          lead_id: number
          next_check_at?: string
          status?: string
          tracked?: boolean
          updated_at?: string
        }
        Update: {
          account_url?: string
          external_id?: number
          field_id?: number
          id_empresa?: number
          last_enum_id?: number | null
          last_error?: string | null
          lead_id?: number
          next_check_at?: string
          status?: string
          tracked?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_kommo_project_sync_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_kommo_project_settings"
            referencedColumns: ["id_empresa"]
          },
          {
            foreignKeyName: "crm_kommo_project_sync_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_activities: {
        Row: {
          created_at: string | null
          crm_user_id: string | null
          descricao: string | null
          id: number
          lead_id: number
          metadata: Json | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          crm_user_id?: string | null
          descricao?: string | null
          id?: number
          lead_id: number
          metadata?: Json | null
          tipo: string
        }
        Update: {
          created_at?: string | null
          crm_user_id?: string | null
          descricao?: string | null
          id?: number
          lead_id?: number
          metadata?: Json | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_activities_crm_user_id_fkey"
            columns: ["crm_user_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_attribution: {
        Row: {
          created_at: string
          crm_lead_id: number
          ctwa_clid: string | null
          fbclid: string | null
          gbraid: string | null
          gclid: string | null
          id: string
          id_empresa: number
          landing_page_url: string | null
          meta_account_id: string | null
          meta_ad_id: string | null
          meta_ad_name: string | null
          meta_adset_id: string | null
          meta_adset_name: string | null
          meta_campaign_id: string | null
          meta_campaign_name: string | null
          meta_enriched_at: string | null
          meta_enrichment_error: string | null
          meta_form_id: string | null
          meta_leadgen_id: string | null
          meta_page_id: string | null
          raw_data: NonNullable<Json>
          referrer_url: string | null
          source_id: string | null
          source_type: string
          updated_at: string
          user_agent: string | null
          utm_ad: string | null
          utm_adgroup: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_id: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          wbraid: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crm_lead_id: number
          ctwa_clid?: string | null
          fbclid?: string | null
          gbraid?: string | null
          gclid?: string | null
          id?: string
          id_empresa: number
          landing_page_url?: string | null
          meta_account_id?: string | null
          meta_ad_id?: string | null
          meta_ad_name?: string | null
          meta_adset_id?: string | null
          meta_adset_name?: string | null
          meta_campaign_id?: string | null
          meta_campaign_name?: string | null
          meta_enriched_at?: string | null
          meta_enrichment_error?: string | null
          meta_form_id?: string | null
          meta_leadgen_id?: string | null
          meta_page_id?: string | null
          raw_data?: NonNullable<Json>
          referrer_url?: string | null
          source_id?: string | null
          source_type: string
          updated_at?: string
          user_agent?: string | null
          utm_ad?: string | null
          utm_adgroup?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_id?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Update: {
          created_at?: string
          crm_lead_id?: number
          ctwa_clid?: string | null
          fbclid?: string | null
          gbraid?: string | null
          gclid?: string | null
          id?: string
          id_empresa?: number
          landing_page_url?: string | null
          meta_account_id?: string | null
          meta_ad_id?: string | null
          meta_ad_name?: string | null
          meta_adset_id?: string | null
          meta_adset_name?: string | null
          meta_campaign_id?: string | null
          meta_campaign_name?: string | null
          meta_enriched_at?: string | null
          meta_enrichment_error?: string | null
          meta_form_id?: string | null
          meta_leadgen_id?: string | null
          meta_page_id?: string | null
          raw_data?: NonNullable<Json>
          referrer_url?: string | null
          source_id?: string | null
          source_type?: string
          updated_at?: string
          user_agent?: string | null
          utm_ad?: string | null
          utm_adgroup?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_id?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          wbraid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_attribution_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_attribution_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_attribution_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "crm_site_lead_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_custom_fields: {
        Row: {
          ativo: boolean
          commercial_key: string | null
          created_at: string
          global_field_id: number | null
          hub_revision: number
          id: number
          id_empresa: number
          nome: string
          obrigatorio: boolean
          opcoes: string[]
          ordem: number
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          commercial_key?: string | null
          created_at?: string
          global_field_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa: number
          nome: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          commercial_key?: string | null
          created_at?: string
          global_field_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa?: number
          nome?: string
          obrigatorio?: boolean
          opcoes?: string[]
          ordem?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_custom_fields_global_field_id_fkey"
            columns: ["global_field_id"]
            isOneToOne: false
            referencedRelation: "crm_global_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_custom_fields_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_custom_values: {
        Row: {
          created_at: string
          field_id: number
          id: number
          lead_id: number
          updated_at: string
          valor_opcoes: string[]
          valor_texto: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_id: number
          id?: number
          lead_id: number
          updated_at?: string
          valor_opcoes?: string[]
          valor_texto?: string | null
        }
        Update: {
          created_at?: string
          field_id?: number
          id?: number
          lead_id?: number
          updated_at?: string
          valor_opcoes?: string[]
          valor_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_custom_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "crm_lead_custom_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_custom_values_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_dispatch_settings: {
        Row: {
          continue_ai_after_qualified_dispatch: boolean
          created_at: string
          cv_distribution_queue_blocked_send_id: string | null
          continue_ai_after_followup_dispatch: boolean
          continue_cadence_after_followup_dispatch: boolean
          cv_distribution_queue_followup_id: string | null
          cv_distribution_queue_visit_id: string | null
          cv_distribution_queue_qualified_id: string | null
          cv_distribution_queue_without_whatsapp_id: string | null
          dispatch_delay_minutes: number
          external_qualification_enabled: boolean
          external_qualification_enabled_at: string | null
          external_stage_blocked_send_id: string | null
          external_stage_lost_id: string | null
          external_stage_qualified_id: string | null
          external_stage_unqualified_id: string | null
          external_stage_visit_scheduled_id: string | null
          external_stage_without_whatsapp_id: string | null
          id: string
          id_empresa: number
          qualification_wait_hours: number
          send_when_qualified: boolean
          stage_with_contact_id: number | null
          stage_without_contact_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          continue_ai_after_qualified_dispatch?: boolean
          created_at?: string
          cv_distribution_queue_blocked_send_id?: string | null
          continue_ai_after_followup_dispatch?: boolean
          continue_cadence_after_followup_dispatch?: boolean
          cv_distribution_queue_followup_id?: string | null
          cv_distribution_queue_visit_id?: string | null
          cv_distribution_queue_qualified_id?: string | null
          cv_distribution_queue_without_whatsapp_id?: string | null
          dispatch_delay_minutes?: number
          external_qualification_enabled?: boolean
          external_qualification_enabled_at?: string | null
          external_stage_blocked_send_id?: string | null
          external_stage_lost_id?: string | null
          external_stage_qualified_id?: string | null
          external_stage_unqualified_id?: string | null
          external_stage_visit_scheduled_id?: string | null
          external_stage_without_whatsapp_id?: string | null
          id?: string
          id_empresa: number
          qualification_wait_hours?: number
          send_when_qualified?: boolean
          stage_with_contact_id?: number | null
          stage_without_contact_id?: number | null
          updated_at?: string
        }
        Update: {
          continue_ai_after_qualified_dispatch?: boolean
          created_at?: string
          cv_distribution_queue_blocked_send_id?: string | null
          continue_ai_after_followup_dispatch?: boolean
          continue_cadence_after_followup_dispatch?: boolean
          cv_distribution_queue_followup_id?: string | null
          cv_distribution_queue_visit_id?: string | null
          cv_distribution_queue_qualified_id?: string | null
          cv_distribution_queue_without_whatsapp_id?: string | null
          dispatch_delay_minutes?: number
          external_qualification_enabled?: boolean
          external_qualification_enabled_at?: string | null
          external_stage_blocked_send_id?: string | null
          external_stage_lost_id?: string | null
          external_stage_qualified_id?: string | null
          external_stage_unqualified_id?: string | null
          external_stage_visit_scheduled_id?: string | null
          external_stage_without_whatsapp_id?: string | null
          id?: string
          id_empresa?: number
          qualification_wait_hours?: number
          send_when_qualified?: boolean
          stage_with_contact_id?: number | null
          stage_without_contact_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_dispatch_settings_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_dispatch_settings_stage_with_contact_id_fkey"
            columns: ["stage_with_contact_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_dispatch_settings_stage_without_contact_id_fkey"
            columns: ["stage_without_contact_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_dispatch_stage_overrides: {
        Row: {
          created_at: string
          cv_distribution_queue_blocked_send_id: string | null
          cv_distribution_queue_without_whatsapp_id: string | null
          external_stage_blocked_send_id: string | null
          external_stage_lost_id: string | null
          external_stage_qualified_id: string | null
          external_stage_unqualified_id: string | null
          external_stage_visit_scheduled_id: string | null
          external_stage_without_whatsapp_id: string | null
          id: string
          id_empreendimento: number
          id_empresa: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cv_distribution_queue_blocked_send_id?: string | null
          cv_distribution_queue_without_whatsapp_id?: string | null
          external_stage_blocked_send_id?: string | null
          external_stage_lost_id?: string | null
          external_stage_qualified_id?: string | null
          external_stage_unqualified_id?: string | null
          external_stage_visit_scheduled_id?: string | null
          external_stage_without_whatsapp_id?: string | null
          id?: string
          id_empreendimento: number
          id_empresa: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          cv_distribution_queue_blocked_send_id?: string | null
          cv_distribution_queue_without_whatsapp_id?: string | null
          external_stage_blocked_send_id?: string | null
          external_stage_lost_id?: string | null
          external_stage_qualified_id?: string | null
          external_stage_unqualified_id?: string | null
          external_stage_visit_scheduled_id?: string | null
          external_stage_without_whatsapp_id?: string | null
          id?: string
          id_empreendimento?: number
          id_empresa?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_dispatch_stage_overrides_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_dispatch_stage_overrides_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_tags: {
        Row: {
          created_at: string | null
          lead_id: number
          tag_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          lead_id: number
          tag_id: number
        }
        Update: {
          created_at?: string | null
          lead_id?: number
          tag_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_tags_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "crm_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_lead_tasks: {
        Row: {
          assigned_to: string
          completed_at: string | null
          created_at: string
          created_by: string
          creation_payload: Json | null
          descricao: string | null
          id: string
          id_empresa: number
          initial_due_at: string | null
          lead_id: number
          opportunity_id: string | null
          prazo: string
          prioridade: Database["public"]["Enums"]["crm_task_priority"]
          priority_rank: number | null
          reminder_minutes: number | null
          request_id: string | null
          revision: number
          source_offer_id: string | null
          status: Database["public"]["Enums"]["crm_task_status"]
          tipo: string
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          creation_payload?: Json | null
          descricao?: string | null
          id?: string
          id_empresa: number
          initial_due_at?: string | null
          lead_id: number
          opportunity_id?: string | null
          prazo: string
          prioridade?: Database["public"]["Enums"]["crm_task_priority"]
          priority_rank?: never
          reminder_minutes?: number | null
          request_id?: string | null
          revision?: number
          source_offer_id?: string | null
          status?: Database["public"]["Enums"]["crm_task_status"]
          tipo?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          creation_payload?: Json | null
          descricao?: string | null
          id?: string
          id_empresa?: number
          initial_due_at?: string | null
          lead_id?: number
          opportunity_id?: string | null
          prazo?: string
          prioridade?: Database["public"]["Enums"]["crm_task_priority"]
          priority_rank?: never
          reminder_minutes?: number | null
          request_id?: string | null
          revision?: number
          source_offer_id?: string | null
          status?: Database["public"]["Enums"]["crm_task_status"]
          tipo?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_lead_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_lead_tasks_source_offer_id_fkey"
            columns: ["source_offer_id"]
            isOneToOne: true
            referencedRelation: "hub_sales_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_opportunity_context"
            columns: ["opportunity_id", "id_empresa", "lead_id"]
            isOneToOne: false
            referencedRelation: "crm_opportunities"
            referencedColumns: ["id", "id_empresa", "lead_id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          conversation_key: string | null
          created_at: string | null
          crm_assigned_to: string | null
          crm_stage_id: number | null
          email: string | null
          feedback: string | null
          historico_token: string
          id: number
          id_empreendimento: number | null
          id_empresa: number
          interesse_comercial: boolean
          lead_id: number | null
          lead_quente: boolean | null
          legacy_conversation_key: string | null
          loft_cliente_id: string | null
          loft_id_negociacao: string | null
          nome: string
          observacoes: string | null
          origem: string
          qualificado: number | null
          qualification_dispatch_started_at: string | null
          rd_client_id: string | null
          rd_deal_id: string | null
          status: string | null
          tags: string[] | null
          telefone: string
          tipo_negociacao: string
          tipo_negociacao_origem: string | null
          updated_at: string | null
          wa_identity_id: string | null
          wa_parent_user_id: string | null
          wa_user_id: string | null
          wa_username: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_key?: string | null
          created_at?: string | null
          crm_assigned_to?: string | null
          crm_stage_id?: number | null
          email?: string | null
          feedback?: string | null
          historico_token?: string
          id?: number
          id_empreendimento?: number | null
          id_empresa: number
          interesse_comercial?: boolean
          lead_id?: number | null
          lead_quente?: boolean | null
          legacy_conversation_key?: string | null
          loft_cliente_id?: string | null
          loft_id_negociacao?: string | null
          nome: string
          observacoes?: string | null
          origem?: string
          qualificado?: number | null
          qualification_dispatch_started_at?: string | null
          rd_client_id?: string | null
          rd_deal_id?: string | null
          status?: string | null
          tags?: string[] | null
          telefone: string
          tipo_negociacao?: string
          tipo_negociacao_origem?: string | null
          updated_at?: string | null
          wa_identity_id?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Update: {
          conversation_key?: string | null
          created_at?: string | null
          crm_assigned_to?: string | null
          crm_stage_id?: number | null
          email?: string | null
          feedback?: string | null
          historico_token?: string
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          interesse_comercial?: boolean
          lead_id?: number | null
          lead_quente?: boolean | null
          legacy_conversation_key?: string | null
          loft_cliente_id?: string | null
          loft_id_negociacao?: string | null
          nome?: string
          observacoes?: string | null
          origem?: string
          qualificado?: number | null
          qualification_dispatch_started_at?: string | null
          rd_client_id?: string | null
          rd_deal_id?: string | null
          status?: string | null
          tags?: string[] | null
          telefone?: string
          tipo_negociacao?: string
          tipo_negociacao_origem?: string | null
          updated_at?: string | null
          wa_identity_id?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_crm_assigned_to_fkey"
            columns: ["crm_assigned_to"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_crm_stage_id_fkey"
            columns: ["crm_stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads_consolidated: {
        Row: {
          created_at: string | null
          data_criacao_crm: string | null
          id: string
          id_crm: string | null
          id_empreendimento: number | null
          id_empresa: number
          interesses_crm_cv: string | null
          nome: string | null
          tags: string | null
          telefone: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_criacao_crm?: string | null
          id?: string
          id_crm?: string | null
          id_empreendimento?: number | null
          id_empresa: number
          interesses_crm_cv?: string | null
          nome?: string | null
          tags?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_criacao_crm?: string | null
          id?: string
          id_crm?: string | null
          id_empreendimento?: number | null
          id_empresa?: number
          interesses_crm_cv?: string | null
          nome?: string | null
          tags?: string | null
          telefone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_consolidated_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_consolidated_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_connection_events: {
        Row: {
          connection_id: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          id_empresa: number
          message: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          id_empresa: number
          message: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          id_empresa?: number
          message?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_connection_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_meta_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_connection_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_meta_connections_monitor"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_connections: {
        Row: {
          active: boolean | null
          connected_at: string | null
          health_status: string
          id: string
          id_empresa: number
          last_error: string | null
          last_health_check_at: string | null
          recovery_backfill_completed_at: string | null
          selected_page_ids: string[]
          token_data_access_expires_at: string | null
          token_expires_at: string | null
          token_last_validated_at: string | null
          token_validation_error: string | null
          user_access_token: string
          user_id_meta: string
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          connected_at?: string | null
          health_status?: string
          id?: string
          id_empresa: number
          last_error?: string | null
          last_health_check_at?: string | null
          recovery_backfill_completed_at?: string | null
          selected_page_ids?: string[]
          token_data_access_expires_at?: string | null
          token_expires_at?: string | null
          token_last_validated_at?: string | null
          token_validation_error?: string | null
          user_access_token: string
          user_id_meta: string
          user_name?: string | null
        }
        Update: {
          active?: boolean | null
          connected_at?: string | null
          health_status?: string
          id?: string
          id_empresa?: number
          last_error?: string | null
          last_health_check_at?: string | null
          recovery_backfill_completed_at?: string | null
          selected_page_ids?: string[]
          token_data_access_expires_at?: string | null
          token_expires_at?: string | null
          token_last_validated_at?: string | null
          token_validation_error?: string | null
          user_access_token?: string
          user_id_meta?: string
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_connections_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_field_mapping: {
        Row: {
          created_at: string | null
          crm_field: string
          form_id: string
          id: string
          id_empresa: number
          meta_field_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          crm_field: string
          form_id: string
          id?: string
          id_empresa: number
          meta_field_key: string
        }
        Update: {
          created_at?: string | null
          crm_field?: string
          form_id?: string
          id?: string
          id_empresa?: number
          meta_field_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_field_mapping_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_forms: {
        Row: {
          active: boolean | null
          connection_id: string | null
          created_at: string | null
          form_id: string
          form_name: string | null
          id: string
          id_empreendimento: number | null
          id_empresa: number
          id_funnel: number | null
          last_recovered_at: string | null
          recover_previous_leads: boolean
          recovery_start_at: string | null
          leads_count: number | null
          modalidade_negociacao: string
          page_access_token: string | null
          page_id: string
          page_name: string | null
          webhook_checked_at: string | null
          webhook_error: string | null
          webhook_subscribed: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          connection_id?: string | null
          created_at?: string | null
          form_id: string
          form_name?: string | null
          id?: string
          id_empreendimento?: number | null
          id_empresa: number
          id_funnel?: number | null
          last_recovered_at?: string | null
          recover_previous_leads?: boolean
          recovery_start_at?: string | null
          leads_count?: number | null
          modalidade_negociacao?: string
          page_access_token?: string | null
          page_id: string
          page_name?: string | null
          webhook_checked_at?: string | null
          webhook_error?: string | null
          webhook_subscribed?: boolean
        }
        Update: {
          active?: boolean | null
          connection_id?: string | null
          created_at?: string | null
          form_id?: string
          form_name?: string | null
          id?: string
          id_empreendimento?: number | null
          id_empresa?: number
          id_funnel?: number | null
          last_recovered_at?: string | null
          recover_previous_leads?: boolean
          recovery_start_at?: string | null
          leads_count?: number | null
          modalidade_negociacao?: string
          page_access_token?: string | null
          page_id?: string
          page_name?: string | null
          webhook_checked_at?: string | null
          webhook_error?: string | null
          webhook_subscribed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_forms_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_meta_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_forms_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_meta_connections_monitor"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_forms_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_forms_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_forms_id_funnel_fkey"
            columns: ["id_funnel"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_leads: {
        Row: {
          created_at: string | null
          crm_lead_id: number | null
          email: string | null
          form_id: string
          id: string
          id_empresa: number
          lead_id_meta: string
          nome: string | null
          raw_data: Json | null
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          crm_lead_id?: number | null
          email?: string | null
          form_id: string
          id?: string
          id_empresa: number
          lead_id_meta: string
          nome?: string | null
          raw_data?: Json | null
          telefone?: string | null
        }
        Update: {
          created_at?: string | null
          crm_lead_id?: number | null
          email?: string | null
          form_id?: string
          id?: string
          id_empresa?: number
          lead_id_meta?: string
          nome?: string | null
          raw_data?: Json | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_leads_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_meta_leads_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_webhook_receipts: {
        Row: {
          crm_lead_id: number | null
          entry_id: string | null
          entry_time: number | null
          error: string | null
          form_id: string
          id: string
          id_empresa: number | null
          leadgen_id: string
          page_id: string
          processed_at: string | null
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          crm_lead_id?: number | null
          entry_id?: string | null
          entry_time?: number | null
          error?: string | null
          form_id: string
          id?: string
          id_empresa?: number | null
          leadgen_id: string
          page_id: string
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Update: {
          crm_lead_id?: number | null
          entry_id?: string | null
          entry_time?: number | null
          error?: string | null
          form_id?: string
          id?: string
          id_empresa?: number | null
          leadgen_id?: string
          page_id?: string
          processed_at?: string | null
          received_at?: string
          status?: string
        }
        Relationships: []
      }
      crm_metricas_sync_control: {
        Row: {
          atendimento_ia: number
          cliente_respondeu: number
          crm: string
          desqualificado: number
          finished_at: string | null
          id: number
          id_empresa: number
          last_error: string | null
          offset_atual: number
          page_limit: number
          pages_per_run: number
          perdido: number
          qualificado: number
          started_at: string
          status: string
          total_estimado: number | null
          total_processado: number
          updated_at: string
          visita_agendada: number
        }
        ComputedFields: never
        Insert: {
          atendimento_ia?: number
          cliente_respondeu?: number
          crm: string
          desqualificado?: number
          finished_at?: string | null
          id?: number
          id_empresa: number
          last_error?: string | null
          offset_atual?: number
          page_limit?: number
          pages_per_run?: number
          perdido?: number
          qualificado?: number
          started_at?: string
          status?: string
          total_estimado?: number | null
          total_processado?: number
          updated_at?: string
          visita_agendada?: number
        }
        Update: {
          atendimento_ia?: number
          cliente_respondeu?: number
          crm?: string
          desqualificado?: number
          finished_at?: string | null
          id?: number
          id_empresa?: number
          last_error?: string | null
          offset_atual?: number
          page_limit?: number
          pages_per_run?: number
          perdido?: number
          qualificado?: number
          started_at?: string
          status?: string
          total_estimado?: number | null
          total_processado?: number
          updated_at?: string
          visita_agendada?: number
        }
        Relationships: []
      }
      crm_notification_reads: {
        Row: {
          crm_user_id: string
          notification_id: string
          read_at: string
        }
        ComputedFields: never
        Insert: {
          crm_user_id: string
          notification_id: string
          read_at?: string
        }
        Update: {
          crm_user_id?: string
          notification_id?: string
          read_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notification_reads_crm_user_id_fkey"
            columns: ["crm_user_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "crm_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_notification_targets: {
        Row: {
          id_empresa: number
          notification_id: string
        }
        ComputedFields: never
        Insert: {
          id_empresa: number
          notification_id: string
        }
        Update: {
          id_empresa?: number
          notification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notification_targets_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "crm_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_notifications: {
        Row: {
          all_empresas: boolean
          created_at: string
          created_by: string | null
          id: string
          link: string | null
          mensagem: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          all_empresas?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          mensagem: string
          titulo: string
        }
        Update: {
          all_empresas?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          link?: string | null
          mensagem?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notifications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_opportunities: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          creation_origin: string
          funnel_id: number
          id: string
          id_empresa: number
          lead_id: number
          module: string
          request_id: string
          stage_id: number
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          creation_origin?: string
          funnel_id: number
          id?: string
          id_empresa: number
          lead_id: number
          module?: string
          request_id: string
          stage_id: number
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          creation_origin?: string
          funnel_id?: number
          id?: string
          id_empresa?: number
          lead_id?: number
          module?: string
          request_id?: string
          stage_id?: number
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_opportunities_assigned_to_id_empresa_fkey"
            columns: ["assigned_to", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "crm_opportunities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_opportunities_funnel_id_id_empresa_fkey"
            columns: ["funnel_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "crm_opportunities_funnel_id_id_empresa_module_fkey"
            columns: ["funnel_id", "id_empresa", "module"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id", "id_empresa", "module"]
          },
          {
            foreignKeyName: "crm_opportunities_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_opportunities_lead_id_id_empresa_fkey"
            columns: ["lead_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "crm_opportunities_stage_id_funnel_id_id_empresa_fkey"
            columns: ["stage_id", "funnel_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id", "id_funnel", "id_empresa"]
          },
          {
            foreignKeyName: "crm_opportunities_stage_id_funnel_id_id_empresa_module_fkey"
            columns: ["stage_id", "funnel_id", "id_empresa", "module"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id", "id_funnel", "id_empresa", "module"]
          },
        ]
      }
      crm_opportunity_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_stage_id: number | null
          id: string
          id_empresa: number
          kind: string
          opportunity_id: string
          to_stage_id: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_stage_id?: number | null
          id?: string
          id_empresa: number
          kind: string
          opportunity_id: string
          to_stage_id: number
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_stage_id?: number | null
          id?: string
          id_empresa?: number
          kind?: string
          opportunity_id?: string
          to_stage_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_opportunity_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_opportunity_events_opportunity_id_id_empresa_fkey"
            columns: ["opportunity_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_opportunities"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      crm_opportunity_tags: {
        Row: {
          created_at: string
          id_empresa: number
          opportunity_id: string
          tag_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id_empresa: number
          opportunity_id: string
          tag_id: number
        }
        Update: {
          created_at?: string
          id_empresa?: number
          opportunity_id?: string
          tag_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_opportunity_tags_opportunity_id_id_empresa_fkey"
            columns: ["opportunity_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_opportunities"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "crm_opportunity_tags_tag_id_id_empresa_fkey"
            columns: ["tag_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_commercial_tags"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      crm_prospeccao_leads: {
        Row: {
          attempts: number
          created_at: string
          crm_lead_id: number | null
          email: string | null
          error: string | null
          id: number
          id_empreendimento: number
          id_empresa: number
          nome: string
          origem_aba: string | null
          origem_arquivo: string | null
          processed_at: string | null
          started_at: string | null
          status: string
          telefone: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          crm_lead_id?: number | null
          email?: string | null
          error?: string | null
          id?: number
          id_empreendimento: number
          id_empresa: number
          nome: string
          origem_aba?: string | null
          origem_arquivo?: string | null
          processed_at?: string | null
          started_at?: string | null
          status?: string
          telefone: string
        }
        Update: {
          attempts?: number
          created_at?: string
          crm_lead_id?: number | null
          email?: string | null
          error?: string | null
          id?: number
          id_empreendimento?: number
          id_empresa?: number
          nome?: string
          origem_aba?: string | null
          origem_arquivo?: string | null
          processed_at?: string | null
          started_at?: string | null
          status?: string
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_prospeccao_leads_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_prospeccao_leads_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_prospeccao_leads_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_rd_connections: {
        Row: {
          access_token: string | null
          active: boolean
          connected_at: string
          created_at: string
          default_id_empreendimento: number | null
          default_id_funnel: number | null
          id: string
          id_empresa: number
          last_error: string | null
          last_event_at: string | null
          oauth_client_id: string | null
          platform_account_id: string | null
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string
          webhook_secret_hash: string | null
          webhook_uuid: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          active?: boolean
          connected_at?: string
          created_at?: string
          default_id_empreendimento?: number | null
          default_id_funnel?: number | null
          id?: string
          id_empresa: number
          last_error?: string | null
          last_event_at?: string | null
          oauth_client_id?: string | null
          platform_account_id?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
          webhook_secret_hash?: string | null
          webhook_uuid?: string | null
        }
        Update: {
          access_token?: string | null
          active?: boolean
          connected_at?: string
          created_at?: string
          default_id_empreendimento?: number | null
          default_id_funnel?: number | null
          id?: string
          id_empresa?: number
          last_error?: string | null
          last_event_at?: string | null
          oauth_client_id?: string | null
          platform_account_id?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
          webhook_secret_hash?: string | null
          webhook_uuid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_rd_connections_default_id_empreendimento_fkey"
            columns: ["default_id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_connections_default_id_funnel_fkey"
            columns: ["default_id_funnel"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_connections_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_rd_events: {
        Row: {
          connection_id: string | null
          contact_email: string | null
          contact_uuid: string | null
          crm_lead_id: number | null
          error: string | null
          event_identifier: string | null
          event_key: string
          event_timestamp: string | null
          event_type: string
          id: string
          id_empreendimento: number | null
          id_empresa: number
          id_funnel: number | null
          processed_at: string | null
          raw_data: NonNullable<Json>
          received_at: string
          source_mapping_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          contact_email?: string | null
          contact_uuid?: string | null
          crm_lead_id?: number | null
          error?: string | null
          event_identifier?: string | null
          event_key: string
          event_timestamp?: string | null
          event_type: string
          id?: string
          id_empreendimento?: number | null
          id_empresa: number
          id_funnel?: number | null
          processed_at?: string | null
          raw_data: NonNullable<Json>
          received_at?: string
          source_mapping_id?: string | null
          status?: string
        }
        Update: {
          connection_id?: string | null
          contact_email?: string | null
          contact_uuid?: string | null
          crm_lead_id?: number | null
          error?: string | null
          event_identifier?: string | null
          event_key?: string
          event_timestamp?: string | null
          event_type?: string
          id?: string
          id_empreendimento?: number | null
          id_empresa?: number
          id_funnel?: number | null
          processed_at?: string | null
          raw_data?: NonNullable<Json>
          received_at?: string
          source_mapping_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_rd_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_rd_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_events_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_events_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_events_id_funnel_fkey"
            columns: ["id_funnel"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_events_source_mapping_id_fkey"
            columns: ["source_mapping_id"]
            isOneToOne: false
            referencedRelation: "crm_rd_source_mappings"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_rd_source_mappings: {
        Row: {
          active: boolean
          connection_id: string
          created_at: string
          event_identifier: string
          id: string
          id_empreendimento: number | null
          id_empresa: number
          id_funnel: number | null
          last_seen_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          connection_id: string
          created_at?: string
          event_identifier: string
          id?: string
          id_empreendimento?: number | null
          id_empresa: number
          id_funnel?: number | null
          last_seen_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          connection_id?: string
          created_at?: string
          event_identifier?: string
          id?: string
          id_empreendimento?: number | null
          id_empresa?: number
          id_funnel?: number | null
          last_seen_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_rd_source_mappings_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_rd_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_source_mappings_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_source_mappings_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_rd_source_mappings_id_funnel_fkey"
            columns: ["id_funnel"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_reporting_integrations: {
        Row: {
          created_at: string
          created_by: string | null
          empresa_ids: number[]
          expires_at: string | null
          id: string
          last_used_at: string | null
          nome: string
          request_count: number
          request_window: string | null
          revoked_at: string | null
          token_hash: string
          token_prefix: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          empresa_ids: number[]
          expires_at?: string | null
          id?: string
          last_used_at?: string | null
          nome: string
          request_count?: number
          request_window?: string | null
          revoked_at?: string | null
          token_hash: string
          token_prefix: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          empresa_ids?: number[]
          expires_at?: string | null
          id?: string
          last_used_at?: string | null
          nome?: string
          request_count?: number
          request_window?: string | null
          revoked_at?: string | null
          token_hash?: string
          token_prefix?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_reporting_integrations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_site_lead_events: {
        Row: {
          crm_lead_id: number | null
          error: string | null
          external_id: string | null
          id: string
          id_empreendimento: number | null
          id_empresa: number
          raw_data: NonNullable<Json>
          received_at: string
          source_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          crm_lead_id?: number | null
          error?: string | null
          external_id?: string | null
          id?: string
          id_empreendimento?: number | null
          id_empresa: number
          raw_data?: NonNullable<Json>
          received_at?: string
          source_id?: string | null
          status?: string
        }
        Update: {
          crm_lead_id?: number | null
          error?: string | null
          external_id?: string | null
          id?: string
          id_empreendimento?: number | null
          id_empresa?: number
          raw_data?: NonNullable<Json>
          received_at?: string
          source_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_site_lead_events_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_lead_events_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_lead_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_lead_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "crm_site_lead_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_site_lead_sources: {
        Row: {
          active: boolean
          allowed_domains: string[]
          created_at: string
          field_mapping: NonNullable<Json>
          id: string
          id_empreendimento: number
          id_empresa: number
          last_error: string | null
          last_lead_at: string | null
          leads_count: number
          nome: string
          origem: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allowed_domains?: string[]
          created_at?: string
          field_mapping?: NonNullable<Json>
          id?: string
          id_empreendimento: number
          id_empresa: number
          last_error?: string | null
          last_lead_at?: string | null
          leads_count?: number
          nome: string
          origem?: string
          token: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          allowed_domains?: string[]
          created_at?: string
          field_mapping?: NonNullable<Json>
          id?: string
          id_empreendimento?: number
          id_empresa?: number
          last_error?: string | null
          last_lead_at?: string | null
          leads_count?: number
          nome?: string
          origem?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_site_lead_sources_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_site_lead_sources_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_stages: {
        Row: {
          ativo: boolean | null
          cor: string | null
          created_at: string | null
          global_stage_id: number | null
          hub_revision: number
          id: number
          id_empresa: number
          id_funnel: number | null
          module: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string | null
          global_stage_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa: number
          id_funnel?: number | null
          module?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean | null
          cor?: string | null
          created_at?: string | null
          global_stage_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa?: number
          id_funnel?: number | null
          module?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_stages_global_stage_id_fkey"
            columns: ["global_stage_id"]
            isOneToOne: false
            referencedRelation: "crm_global_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_stages_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_stages_id_funnel_fkey"
            columns: ["id_funnel"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_tags: {
        Row: {
          cor: string | null
          created_at: string | null
          global_tag_id: number | null
          hub_revision: number
          id: number
          id_empresa: number
          nome: string
        }
        ComputedFields: never
        Insert: {
          cor?: string | null
          created_at?: string | null
          global_tag_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa: number
          nome: string
        }
        Update: {
          cor?: string | null
          created_at?: string | null
          global_tag_id?: number | null
          hub_revision?: number
          id?: number
          id_empresa?: number
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_tags_global_tag_id_fkey"
            columns: ["global_tag_id"]
            isOneToOne: false
            referencedRelation: "crm_global_tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_tags_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_user_company_access: {
        Row: {
          created_at: string
          created_by: string | null
          crm_user_id: string
          id_empresa: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          crm_user_id: string
          id_empresa: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          crm_user_id?: string
          id_empresa?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_user_company_access_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_user_company_access_crm_user_id_fkey"
            columns: ["crm_user_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_user_company_access_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_users: {
        Row: {
          active: boolean | null
          auth_user_id: string | null
          created_at: string | null
          email: string
          id: string
          id_empresa: number | null
          nome: string
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          auth_user_id?: string | null
          created_at?: string | null
          email: string
          id?: string
          id_empresa?: number | null
          nome: string
          role: string
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          auth_user_id?: string | null
          created_at?: string | null
          email?: string
          id?: string
          id_empresa?: number | null
          nome?: string
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_users_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_whatsapp_connections: {
        Row: {
          access_token_ciphertext: string
          activation_status: string
          business_id: string | null
          business_name: string | null
          connected_at: string
          connected_by: string | null
          created_at: string
          disconnected_at: string | null
          id: string
          id_empresa: number
          last_error: string | null
          last_health_check_at: string | null
          phone_registered: boolean
          registration_pin_ciphertext: string | null
          status: string
          token_expires_at: string | null
          updated_at: string
          waba_id: string
          webhook_subscribed: boolean
        }
        ComputedFields: never
        Insert: {
          access_token_ciphertext: string
          activation_status?: string
          business_id?: string | null
          business_name?: string | null
          connected_at?: string
          connected_by?: string | null
          created_at?: string
          disconnected_at?: string | null
          id?: string
          id_empresa: number
          last_error?: string | null
          last_health_check_at?: string | null
          phone_registered?: boolean
          registration_pin_ciphertext?: string | null
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          waba_id: string
          webhook_subscribed?: boolean
        }
        Update: {
          access_token_ciphertext?: string
          activation_status?: string
          business_id?: string | null
          business_name?: string | null
          connected_at?: string
          connected_by?: string | null
          created_at?: string
          disconnected_at?: string | null
          id?: string
          id_empresa?: number
          last_error?: string | null
          last_health_check_at?: string | null
          phone_registered?: boolean
          registration_pin_ciphertext?: string | null
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          waba_id?: string
          webhook_subscribed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_connections_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_whatsapp_onboarding_sessions: {
        Row: {
          auth_user_id: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          id_empresa: number
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          id_empresa: number
        }
        Update: {
          auth_user_id?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          id_empresa?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_onboarding_sessions_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_whatsapp_phone_numbers: {
        Row: {
          active: boolean
          code_verification_status: string | null
          connection_id: string
          created_at: string
          display_phone_number: string | null
          id: string
          id_empresa: number
          name_status: string | null
          phone_number_id: string
          platform_status: string | null
          quality_rating: string | null
          updated_at: string
          verified_name: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code_verification_status?: string | null
          connection_id: string
          created_at?: string
          display_phone_number?: string | null
          id?: string
          id_empresa: number
          name_status?: string | null
          phone_number_id: string
          platform_status?: string | null
          quality_rating?: string | null
          updated_at?: string
          verified_name?: string | null
        }
        Update: {
          active?: boolean
          code_verification_status?: string | null
          connection_id?: string
          created_at?: string
          display_phone_number?: string | null
          id?: string
          id_empresa?: number
          name_status?: string | null
          phone_number_id?: string
          platform_status?: string | null
          quality_rating?: string | null
          updated_at?: string
          verified_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_phone_numbers_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_whatsapp_phone_numbers_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_whatsapp_review_events: {
        Row: {
          connection_id: string | null
          created_at: string
          event_key: string
          event_type: string
          id: string
          id_empresa: number
          message_id: string | null
          occurred_at: string
          payload: NonNullable<Json>
          phone_number_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          event_key: string
          event_type: string
          id?: string
          id_empresa: number
          message_id?: string | null
          occurred_at?: string
          payload?: NonNullable<Json>
          phone_number_id?: string | null
          source: string
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          event_key?: string
          event_type?: string
          id?: string
          id_empresa?: number
          message_id?: string | null
          occurred_at?: string
          payload?: NonNullable<Json>
          phone_number_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_review_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "crm_whatsapp_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_whatsapp_review_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      empreendimento: {
        Row: {
          admin_revision: number
          area_lazer: string | null
          c2s_fila_locacao_id: number | null
          c2s_fila_venda_id: number | null
          c2s_keywords_empreendimento: string | null
          condicao: string | null
          created_at: string | null
          cv_id_empreendimento: string | null
          descricao_instrucoes: string | null
          diferenciais_condominio: string | null
          diferenciais_imovel: string | null
          endereco_visita: string | null
          fila_id_facilita_qualificado: number | null
          fila_id_facilita_visita: number | null
          google_maps_link: string | null
          id: number
          id_empresa: number
          idioma_cliente: string | null
          incorporadora: string | null
          localizacao: string | null
          mensagem_visita: string | null
          metragem: string | null
          modalidade_negociacao: string
          nome: string
          numero_vagas: string | null
          outras_info: string | null
          prazo_entrega: string | null
          preco: string | null
          primeira_mensagem: string | null
          rd_empreendimento_id: string | null
          source_id_anuncio: string | null
          status: string | null
          template_msg_inicial: string | null
          tipo: string | null
          tipologia: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_revision?: number
          area_lazer?: string | null
          c2s_fila_locacao_id?: number | null
          c2s_fila_venda_id?: number | null
          c2s_keywords_empreendimento?: string | null
          condicao?: string | null
          created_at?: string | null
          cv_id_empreendimento?: string | null
          descricao_instrucoes?: string | null
          diferenciais_condominio?: string | null
          diferenciais_imovel?: string | null
          endereco_visita?: string | null
          fila_id_facilita_qualificado?: number | null
          fila_id_facilita_visita?: number | null
          google_maps_link?: string | null
          id?: number
          id_empresa: number
          idioma_cliente?: string | null
          incorporadora?: string | null
          localizacao?: string | null
          mensagem_visita?: string | null
          metragem?: string | null
          modalidade_negociacao?: string
          nome: string
          numero_vagas?: string | null
          outras_info?: string | null
          prazo_entrega?: string | null
          preco?: string | null
          primeira_mensagem?: string | null
          rd_empreendimento_id?: string | null
          source_id_anuncio?: string | null
          status?: string | null
          template_msg_inicial?: string | null
          tipo?: string | null
          tipologia?: string | null
          updated_at?: string | null
        }
        Update: {
          admin_revision?: number
          area_lazer?: string | null
          c2s_fila_locacao_id?: number | null
          c2s_fila_venda_id?: number | null
          c2s_keywords_empreendimento?: string | null
          condicao?: string | null
          created_at?: string | null
          cv_id_empreendimento?: string | null
          descricao_instrucoes?: string | null
          diferenciais_condominio?: string | null
          diferenciais_imovel?: string | null
          endereco_visita?: string | null
          fila_id_facilita_qualificado?: number | null
          fila_id_facilita_visita?: number | null
          google_maps_link?: string | null
          id?: number
          id_empresa?: number
          idioma_cliente?: string | null
          incorporadora?: string | null
          localizacao?: string | null
          mensagem_visita?: string | null
          metragem?: string | null
          modalidade_negociacao?: string
          nome?: string
          numero_vagas?: string | null
          outras_info?: string | null
          prazo_entrega?: string | null
          preco?: string | null
          primeira_mensagem?: string | null
          rd_empreendimento_id?: string | null
          source_id_anuncio?: string | null
          status?: string | null
          template_msg_inicial?: string | null
          tipo?: string | null
          tipologia?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "empreendimento_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      empresa_conhecimento: {
        Row: {
          categoria: string
          conteudo: string
          created_at: string
          id: number
          id_empresa: number
          ordem: number
          titulo: string
          updated_at: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          conteudo: string
          created_at?: string
          id?: never
          id_empresa: number
          ordem?: number
          titulo: string
          updated_at?: string
          versao?: number
        }
        Update: {
          categoria?: string
          conteudo?: string
          created_at?: string
          id?: never
          id_empresa?: number
          ordem?: number
          titulo?: string
          updated_at?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "empresa_conhecimento_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      empresa_dados: {
        Row: {
          admin_revision: number
          allow_simultaneous_visits: boolean
          booking_rules: Json | null
          booking_rules_text: string | null
          c2s_company_id: string | null
          c2s_fila_locacao_id: number | null
          c2s_fila_venda_id: number | null
          calendar_mail: string | null
          codigo_hub: string | null
          created_at: string | null
          default_crm: string | null
          email_aviso: string | null
          email_message: string | null
          id: number
          id_group: string | null
          id_meta_account: string | null
          id_phone_number: string | null
          modalidade_negociacao: string
          nome: string
          nome_atendente_ia: string | null
          numero: string | null
          numero_superior: string | null
          perfil_atendimento: string | null
          redes_sociais: string | null
          run_report: boolean | null
          site: string | null
          template_msg_inicial: string | null
          updated_at: string | null
          webhook_status: boolean | null
        }
        ComputedFields: never
        Insert: {
          admin_revision?: number
          allow_simultaneous_visits?: boolean
          booking_rules?: Json | null
          booking_rules_text?: string | null
          c2s_company_id?: string | null
          c2s_fila_locacao_id?: number | null
          c2s_fila_venda_id?: number | null
          calendar_mail?: string | null
          codigo_hub?: string | null
          created_at?: string | null
          default_crm?: string | null
          email_aviso?: string | null
          email_message?: string | null
          id?: number
          id_group?: string | null
          id_meta_account?: string | null
          id_phone_number?: string | null
          modalidade_negociacao?: string
          nome: string
          nome_atendente_ia?: string | null
          numero?: string | null
          numero_superior?: string | null
          perfil_atendimento?: string | null
          redes_sociais?: string | null
          run_report?: boolean | null
          site?: string | null
          template_msg_inicial?: string | null
          updated_at?: string | null
          webhook_status?: boolean | null
        }
        Update: {
          admin_revision?: number
          allow_simultaneous_visits?: boolean
          booking_rules?: Json | null
          booking_rules_text?: string | null
          c2s_company_id?: string | null
          c2s_fila_locacao_id?: number | null
          c2s_fila_venda_id?: number | null
          calendar_mail?: string | null
          codigo_hub?: string | null
          created_at?: string | null
          default_crm?: string | null
          email_aviso?: string | null
          email_message?: string | null
          id?: number
          id_group?: string | null
          id_meta_account?: string | null
          id_phone_number?: string | null
          modalidade_negociacao?: string
          nome?: string
          nome_atendente_ia?: string | null
          numero?: string | null
          numero_superior?: string | null
          perfil_atendimento?: string | null
          redes_sociais?: string | null
          run_report?: boolean | null
          site?: string | null
          template_msg_inicial?: string | null
          updated_at?: string | null
          webhook_status?: boolean | null
        }
        Relationships: []
      }
      epura_leads: {
        Row: {
          atendido_em: string | null
          data_cadastro_cv: string
          email: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          last_error: string | null
          nome: string
          status: string
          telefone: string
          tentativas: number
        }
        ComputedFields: never
        Insert: {
          atendido_em?: string | null
          data_cadastro_cv?: string
          email?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          last_error?: string | null
          nome: string
          status?: string
          telefone: string
          tentativas?: number
        }
        Update: {
          atendido_em?: string | null
          data_cadastro_cv?: string
          email?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          last_error?: string | null
          nome?: string
          status?: string
          telefone?: string
          tentativas?: number
        }
        Relationships: []
      }
      error_handling: {
        Row: {
          created_at: string
          description: string | null
          id: number
          node_name: string | null
          url: string | null
          workflow_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: number
          node_name?: string | null
          url?: string | null
          workflow_name?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: number
          node_name?: string | null
          url?: string | null
          workflow_name?: string | null
        }
        Relationships: []
      }
      fila_leads: {
        Row: {
          attempt_count: number
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          crm_provider: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number | null
          id_lead: string | null
          last_error: string | null
          processed_at: string | null
          status: string | null
          verificado: number | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          crm_provider?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          id_lead?: string | null
          last_error?: string | null
          processed_at?: string | null
          status?: string | null
          verificado?: number | null
        }
        Update: {
          attempt_count?: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          crm_provider?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          id_lead?: string | null
          last_error?: string | null
          processed_at?: string | null
          status?: string | null
          verificado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fila_leads_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fila_leads_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_attempts_v2: {
        Row: {
          accepted_at: string | null
          attempt_number: number
          confirmation_deadline_at: string | null
          created_at: string
          crm_delivery_notified_at: string | null
          crm_failure_notified_at: string | null
          delivered_at: string | null
          dispatch_id: number
          error_code: string | null
          error_message: string | null
          failed_at: string | null
          id: number
          meta_message_id: string | null
          meta_response: NonNullable<Json>
          read_at: string | null
          requested_at: string | null
          sent_at: string | null
          status: string
          updated_at: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          attempt_number: number
          confirmation_deadline_at?: string | null
          created_at?: string
          crm_delivery_notified_at?: string | null
          crm_failure_notified_at?: string | null
          delivered_at?: string | null
          dispatch_id: number
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: never
          meta_message_id?: string | null
          meta_response?: NonNullable<Json>
          read_at?: string | null
          requested_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          attempt_number?: number
          confirmation_deadline_at?: string | null
          created_at?: string
          crm_delivery_notified_at?: string | null
          crm_failure_notified_at?: string | null
          delivered_at?: string | null
          dispatch_id?: number
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: never
          meta_message_id?: string | null
          meta_response?: NonNullable<Json>
          read_at?: string | null
          requested_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followup_attempts_v2_dispatch_id_fkey"
            columns: ["dispatch_id"]
            isOneToOne: false
            referencedRelation: "followup_dispatches_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_attempts_v2_wa_message_id_fkey"
            columns: ["wa_message_id"]
            isOneToOne: false
            referencedRelation: "wa_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_classifier_settings_v2: {
        Row: {
          classifier_mode: string
          created_at: string
          enabled_contexts: string[]
          id_empresa: number
          low_confidence_action: string
          metadata: NonNullable<Json>
          minimum_confidence: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classifier_mode?: string
          created_at?: string
          enabled_contexts?: string[]
          id_empresa: number
          low_confidence_action?: string
          metadata?: NonNullable<Json>
          minimum_confidence?: number
          updated_at?: string
        }
        Update: {
          classifier_mode?: string
          created_at?: string
          enabled_contexts?: string[]
          id_empresa?: number
          low_confidence_action?: string
          metadata?: NonNullable<Json>
          minimum_confidence?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_classifier_settings_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_completion_events_v2: {
        Row: {
          attempts: number
          claimed_at: string | null
          claimed_by: string | null
          classification: string
          created_at: string
          enrollment_id: number | null
          final_dispatch_id: number
          id: number
          id_empresa: number
          last_error: string | null
          lead_id: number
          max_attempts: number
          payload_snapshot: NonNullable<Json>
          policy_id: number
          processed_at: string | null
          scheduled_at: string
          sequence_id: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          claimed_by?: string | null
          classification: string
          created_at?: string
          enrollment_id?: number | null
          final_dispatch_id: number
          id?: number
          id_empresa: number
          last_error?: string | null
          lead_id: number
          max_attempts?: number
          payload_snapshot?: NonNullable<Json>
          policy_id: number
          processed_at?: string | null
          scheduled_at?: string
          sequence_id: number
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          claimed_by?: string | null
          classification?: string
          created_at?: string
          enrollment_id?: number | null
          final_dispatch_id?: number
          id?: number
          id_empresa?: number
          last_error?: string | null
          lead_id?: number
          max_attempts?: number
          payload_snapshot?: NonNullable<Json>
          policy_id?: number
          processed_at?: string | null
          scheduled_at?: string
          sequence_id?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_completion_events_v2_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "followup_enrollments_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_completion_events_v2_final_dispatch_id_fkey"
            columns: ["final_dispatch_id"]
            isOneToOne: true
            referencedRelation: "followup_dispatches_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_completion_events_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_completion_events_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_completion_events_v2_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "followup_completion_policies_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_completion_events_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_completion_policies_v2: {
        Row: {
          cancellation_reason_id: string | null
          cancellation_reason_name: string | null
          created_at: string
          dispatch_delay_minutes: number
          enabled: boolean
          id: number
          max_attempts: number
          qualified_enabled: boolean
          qualified_mark_as_lost: boolean
          qualified_queue_id: string | null
          qualified_send_to_queue: boolean
          qualified_tags: string[]
          sequence_id: number
          unqualified_enabled: boolean
          unqualified_mark_as_lost: boolean
          unqualified_queue_id: string | null
          unqualified_send_to_queue: boolean
          unqualified_tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason_id?: string | null
          cancellation_reason_name?: string | null
          created_at?: string
          dispatch_delay_minutes?: number
          enabled?: boolean
          id?: number
          max_attempts?: number
          qualified_enabled?: boolean
          qualified_mark_as_lost?: boolean
          qualified_queue_id?: string | null
          qualified_send_to_queue?: boolean
          qualified_tags?: string[]
          sequence_id: number
          unqualified_enabled?: boolean
          unqualified_mark_as_lost?: boolean
          unqualified_queue_id?: string | null
          unqualified_send_to_queue?: boolean
          unqualified_tags?: string[]
          updated_at?: string
        }
        Update: {
          cancellation_reason_id?: string | null
          cancellation_reason_name?: string | null
          created_at?: string
          dispatch_delay_minutes?: number
          enabled?: boolean
          id?: number
          max_attempts?: number
          qualified_enabled?: boolean
          qualified_mark_as_lost?: boolean
          qualified_queue_id?: string | null
          qualified_send_to_queue?: boolean
          qualified_tags?: string[]
          sequence_id?: number
          unqualified_enabled?: boolean
          unqualified_mark_as_lost?: boolean
          unqualified_queue_id?: string | null
          unqualified_send_to_queue?: boolean
          unqualified_tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_completion_policies_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: true
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_context_decisions_v2: {
        Row: {
          action: string
          blocked_reason: string | null
          classifier_version: string
          confidence: number
          context: string
          created_at: string
          decision_snapshot: NonNullable<Json>
          expires_at: string | null
          id: number
          id_empresa: number
          lead_id: number
          next_eligible_at: string | null
          source_event_key: string
          source_message_at: string
          source_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          blocked_reason?: string | null
          classifier_version: string
          confidence: number
          context: string
          created_at?: string
          decision_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id?: never
          id_empresa: number
          lead_id: number
          next_eligible_at?: string | null
          source_event_key: string
          source_message_at: string
          source_message_id?: string | null
        }
        Update: {
          action?: string
          blocked_reason?: string | null
          classifier_version?: string
          confidence?: number
          context?: string
          created_at?: string
          decision_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id?: never
          id_empresa?: number
          lead_id?: number
          next_eligible_at?: string | null
          source_event_key?: string
          source_message_at?: string
          source_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followup_context_decisions_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_decisions_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_context_policies_v2: {
        Row: {
          allow_outside_send_window: boolean
          context: string
          created_at: string
          default_action: string
          default_delay_minutes: number | null
          fallback_allowed: boolean
          id: number
          id_empresa: number | null
          is_active: boolean
          max_followups: number
          metadata: NonNullable<Json>
          requires_approved_template: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_outside_send_window?: boolean
          context: string
          created_at?: string
          default_action: string
          default_delay_minutes?: number | null
          fallback_allowed?: boolean
          id?: never
          id_empresa?: number | null
          is_active?: boolean
          max_followups?: number
          metadata?: NonNullable<Json>
          requires_approved_template?: boolean
          updated_at?: string
        }
        Update: {
          allow_outside_send_window?: boolean
          context?: string
          created_at?: string
          default_action?: string
          default_delay_minutes?: number | null
          fallback_allowed?: boolean
          id?: never
          id_empresa?: number | null
          is_active?: boolean
          max_followups?: number
          metadata?: NonNullable<Json>
          requires_approved_template?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_context_policies_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_context_route_simulations_v2: {
        Row: {
          action: string
          classifier_version: string
          context: string
          created_at: string
          decision_id: number
          enrollment_id: number | null
          id_empresa: number
          lead_id: number
          meta_template_language: string | null
          meta_template_name: string | null
          outcome: string
          proposed_at: string | null
          reason: string | null
          replaced_step_order: number | null
          route_id: number | null
          sequence_id: number | null
          simulation_snapshot: NonNullable<Json>
          source_message_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          classifier_version: string
          context: string
          created_at?: string
          decision_id: number
          enrollment_id?: number | null
          id_empresa: number
          lead_id: number
          meta_template_language?: string | null
          meta_template_name?: string | null
          outcome: string
          proposed_at?: string | null
          reason?: string | null
          replaced_step_order?: number | null
          route_id?: number | null
          sequence_id?: number | null
          simulation_snapshot?: NonNullable<Json>
          source_message_at: string
          updated_at?: string
        }
        Update: {
          action?: string
          classifier_version?: string
          context?: string
          created_at?: string
          decision_id?: number
          enrollment_id?: number | null
          id_empresa?: number
          lead_id?: number
          meta_template_language?: string | null
          meta_template_name?: string | null
          outcome?: string
          proposed_at?: string | null
          reason?: string | null
          replaced_step_order?: number | null
          route_id?: number | null
          sequence_id?: number | null
          simulation_snapshot?: NonNullable<Json>
          source_message_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_context_route_simulations_v2_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "followup_context_decisions_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "followup_enrollments_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "followup_context_template_routes_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_context_state_v2: {
        Row: {
          action: string
          blocked_reason: string | null
          classifier_version: string
          confidence: number
          context: string
          created_at: string
          decision_snapshot: NonNullable<Json>
          expires_at: string | null
          id_empresa: number
          lead_id: number
          next_eligible_at: string | null
          source_event_key: string
          source_message_at: string
          source_message_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          blocked_reason?: string | null
          classifier_version: string
          confidence: number
          context: string
          created_at?: string
          decision_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id_empresa: number
          lead_id: number
          next_eligible_at?: string | null
          source_event_key: string
          source_message_at: string
          source_message_id?: string | null
          updated_at?: string
        }
        Update: {
          action?: string
          blocked_reason?: string | null
          classifier_version?: string
          confidence?: number
          context?: string
          created_at?: string
          decision_snapshot?: NonNullable<Json>
          expires_at?: string | null
          id_empresa?: number
          lead_id?: number
          next_eligible_at?: string | null
          source_event_key?: string
          source_message_at?: string
          source_message_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_context_state_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_state_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_context_template_routes_v2: {
        Row: {
          approval_status: string
          context: string
          created_at: string
          id: number
          id_empresa: number
          is_active: boolean
          meta_account_source_company_id: number
          meta_template_language: string
          meta_template_name: string
          metadata: NonNullable<Json>
          parameter_mapping: NonNullable<Json>
          shadow_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          context: string
          created_at?: string
          id?: never
          id_empresa: number
          is_active?: boolean
          meta_account_source_company_id: number
          meta_template_language?: string
          meta_template_name: string
          metadata?: NonNullable<Json>
          parameter_mapping?: NonNullable<Json>
          shadow_enabled?: boolean
          updated_at?: string
        }
        Update: {
          approval_status?: string
          context?: string
          created_at?: string
          id?: never
          id_empresa?: number
          is_active?: boolean
          meta_account_source_company_id?: number
          meta_template_language?: string
          meta_template_name?: string
          metadata?: NonNullable<Json>
          parameter_mapping?: NonNullable<Json>
          shadow_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_context_template_rou_meta_account_source_company__fkey"
            columns: ["meta_account_source_company_id"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_template_routes_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_crm_events_v2: {
        Row: {
          attempt_id: number
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          crm_provider: string | null
          crm_stage_id: string | null
          dispatch_id: number
          event_type: string
          id: number
          id_empresa: number
          last_error: string | null
          lead_id: number
          message_body: string
          metadata: NonNullable<Json>
          processed_at: string | null
          status: string
          subject: string
          updated_at: string
          wa_message_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          crm_provider?: string | null
          crm_stage_id?: string | null
          dispatch_id: number
          event_type: string
          id?: never
          id_empresa: number
          last_error?: string | null
          lead_id: number
          message_body: string
          metadata?: NonNullable<Json>
          processed_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          wa_message_id: string
        }
        Update: {
          attempt_id?: number
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          crm_provider?: string | null
          crm_stage_id?: string | null
          dispatch_id?: number
          event_type?: string
          id?: never
          id_empresa?: number
          last_error?: string | null
          lead_id?: number
          message_body?: string
          metadata?: NonNullable<Json>
          processed_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          wa_message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_crm_events_v2_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "followup_attempts_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_crm_events_v2_dispatch_id_fkey"
            columns: ["dispatch_id"]
            isOneToOne: false
            referencedRelation: "followup_dispatches_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_crm_events_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_crm_events_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_crm_events_v2_wa_message_id_fkey"
            columns: ["wa_message_id"]
            isOneToOne: false
            referencedRelation: "wa_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_dispatches_v2: {
        Row: {
          cancellation_reason: string | null
          claimed_at: string | null
          claimed_by: string | null
          completed_at: string | null
          context_snapshot: NonNullable<Json>
          conversation_context: string
          created_at: string
          delivered_at: string | null
          dry_run: boolean
          enrollment_id: number | null
          failed_at: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          idempotency_key: string
          lead_id: number
          rendered_crm_message: string | null
          scheduled_at: string
          sent_to_meta_at: string | null
          sequence_id: number
          status: string
          step_id: number
          updated_at: string
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          context_snapshot?: NonNullable<Json>
          conversation_context: string
          created_at?: string
          delivered_at?: string | null
          dry_run?: boolean
          enrollment_id?: number | null
          failed_at?: string | null
          id?: never
          id_empreendimento?: number | null
          id_empresa: number
          idempotency_key: string
          lead_id: number
          rendered_crm_message?: string | null
          scheduled_at: string
          sent_to_meta_at?: string | null
          sequence_id: number
          status?: string
          step_id: number
          updated_at?: string
          variant_id: number
        }
        Update: {
          cancellation_reason?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          context_snapshot?: NonNullable<Json>
          conversation_context?: string
          created_at?: string
          delivered_at?: string | null
          dry_run?: boolean
          enrollment_id?: number | null
          failed_at?: string | null
          id?: never
          id_empreendimento?: number | null
          id_empresa?: number
          idempotency_key?: string
          lead_id?: number
          rendered_crm_message?: string | null
          scheduled_at?: string
          sent_to_meta_at?: string | null
          sequence_id?: number
          status?: string
          step_id?: number
          updated_at?: string
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "followup_dispatches_v2_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "followup_enrollments_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "followup_steps_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_dispatches_v2_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "followup_variants_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_engine_settings_v2: {
        Row: {
          created_at: string
          engine_mode: string
          id_empresa: number
          last_claimed_at: string | null
          live_batch_size: number
          metadata: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engine_mode?: string
          id_empresa: number
          last_claimed_at?: string | null
          live_batch_size?: number
          metadata?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          engine_mode?: string
          id_empresa?: number
          last_claimed_at?: string | null
          live_batch_size?: number
          metadata?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_engine_settings_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_enrollments_v2: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          context_snapshot: NonNullable<Json>
          created_at: string
          enrolled_at: string
          id: number
          last_evaluated_at: string | null
          lead_id: number
          next_step_order: number
          sequence_id: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          context_snapshot?: NonNullable<Json>
          created_at?: string
          enrolled_at?: string
          id?: never
          last_evaluated_at?: string | null
          lead_id: number
          next_step_order?: number
          sequence_id: number
          status?: string
          updated_at?: string
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          context_snapshot?: NonNullable<Json>
          created_at?: string
          enrolled_at?: string
          id?: never
          last_evaluated_at?: string | null
          lead_id?: number
          next_step_order?: number
          sequence_id?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_enrollments_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_enrollments_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_sequences_v2: {
        Row: {
          activated_at: string | null
          audience_scope: string
          created_at: string
          delivery_timeout_minutes: number
          eligibility_mode: string
          eligibility_since: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          max_attempts: number
          metadata: NonNullable<Json>
          nome: string
          send_window_end: string | null
          send_window_start: string | null
          status: string
          stop_on_failure: boolean
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          audience_scope?: string
          created_at?: string
          delivery_timeout_minutes?: number
          eligibility_mode?: string
          eligibility_since?: string | null
          id?: never
          id_empreendimento?: number | null
          id_empresa: number
          max_attempts?: number
          metadata?: NonNullable<Json>
          nome: string
          send_window_end?: string | null
          send_window_start?: string | null
          status?: string
          stop_on_failure?: boolean
          timezone?: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          audience_scope?: string
          created_at?: string
          delivery_timeout_minutes?: number
          eligibility_mode?: string
          eligibility_since?: string | null
          id?: never
          id_empreendimento?: number | null
          id_empresa?: number
          max_attempts?: number
          metadata?: NonNullable<Json>
          nome?: string
          send_window_end?: string | null
          send_window_start?: string | null
          status?: string
          stop_on_failure?: boolean
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_sequences_v2_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_sequences_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_steps: {
        Row: {
          created_at: string | null
          etapa: number
          id: number
          id_empreendimento: number | null
          id_empresa: number
          id_situacao: number | null
          id_situacao_b: number | null
          id_situacao_c: number | null
          is_active: boolean | null
          message_template: string | null
          message_template_b: string | null
          message_template_c: string | null
          minutes_delay: number
          minutes_delay_b: number | null
          minutes_delay_c: number | null
          nome: string | null
          parameters: string | null
          parameters_b: string | null
          parameters_c: string | null
          template_name: string
          template_name_b: string | null
          template_name_c: string | null
          template_name_sem_emp: string | null
          type: string | null
          updated_at: string | null
          url_imagem: string | null
          url_imagem_b: string | null
          url_imagem_c: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          etapa: number
          id?: number
          id_empreendimento?: number | null
          id_empresa: number
          id_situacao?: number | null
          id_situacao_b?: number | null
          id_situacao_c?: number | null
          is_active?: boolean | null
          message_template?: string | null
          message_template_b?: string | null
          message_template_c?: string | null
          minutes_delay?: number
          minutes_delay_b?: number | null
          minutes_delay_c?: number | null
          nome?: string | null
          parameters?: string | null
          parameters_b?: string | null
          parameters_c?: string | null
          template_name: string
          template_name_b?: string | null
          template_name_c?: string | null
          template_name_sem_emp?: string | null
          type?: string | null
          updated_at?: string | null
          url_imagem?: string | null
          url_imagem_b?: string | null
          url_imagem_c?: string | null
        }
        Update: {
          created_at?: string | null
          etapa?: number
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          id_situacao?: number | null
          id_situacao_b?: number | null
          id_situacao_c?: number | null
          is_active?: boolean | null
          message_template?: string | null
          message_template_b?: string | null
          message_template_c?: string | null
          minutes_delay?: number
          minutes_delay_b?: number | null
          minutes_delay_c?: number | null
          nome?: string | null
          parameters?: string | null
          parameters_b?: string | null
          parameters_c?: string | null
          template_name?: string
          template_name_b?: string | null
          template_name_c?: string | null
          template_name_sem_emp?: string | null
          type?: string | null
          updated_at?: string | null
          url_imagem?: string | null
          url_imagem_b?: string | null
          url_imagem_c?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followup_steps_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_steps_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_steps_v2: {
        Row: {
          created_at: string
          delay_minutes: number
          id: number
          id_situacao: number | null
          is_active: boolean
          nome: string | null
          sequence_id: number
          step_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delay_minutes: number
          id?: never
          id_situacao?: number | null
          is_active?: boolean
          nome?: string | null
          sequence_id: number
          step_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          delay_minutes?: number
          id?: never
          id_situacao?: number | null
          is_active?: boolean
          nome?: string | null
          sequence_id?: number
          step_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_steps_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_test_authorizations_v2: {
        Row: {
          created_at: string
          dispatch_id: number | null
          expected_phone: string
          expires_at: string
          id: string
          id_empresa: number
          lead_id: number
          metadata: NonNullable<Json>
          sequence_id: number
          status: string
          step_id: number
          updated_at: string
          used_at: string | null
          variant_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dispatch_id?: number | null
          expected_phone: string
          expires_at: string
          id?: string
          id_empresa: number
          lead_id: number
          metadata?: NonNullable<Json>
          sequence_id: number
          status?: string
          step_id: number
          updated_at?: string
          used_at?: string | null
          variant_id: number
        }
        Update: {
          created_at?: string
          dispatch_id?: number | null
          expected_phone?: string
          expires_at?: string
          id?: string
          id_empresa?: number
          lead_id?: number
          metadata?: NonNullable<Json>
          sequence_id?: number
          status?: string
          step_id?: number
          updated_at?: string
          used_at?: string | null
          variant_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "followup_test_authorizations_v2_dispatch_id_fkey"
            columns: ["dispatch_id"]
            isOneToOne: false
            referencedRelation: "followup_dispatches_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_test_authorizations_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_test_authorizations_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_test_authorizations_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_test_authorizations_v2_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "followup_steps_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_test_authorizations_v2_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "followup_variants_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      followup_variants_v2: {
        Row: {
          conversation_context: string
          created_at: string
          crm_message_template: string | null
          delay_minutes: number | null
          id: number
          id_situacao: number | null
          is_active: boolean
          media_url: string | null
          meta_template_language: string
          meta_template_name: string
          metadata: NonNullable<Json>
          parameter_mapping: NonNullable<Json>
          step_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_context: string
          created_at?: string
          crm_message_template?: string | null
          delay_minutes?: number | null
          id?: never
          id_situacao?: number | null
          is_active?: boolean
          media_url?: string | null
          meta_template_language?: string
          meta_template_name: string
          metadata?: NonNullable<Json>
          parameter_mapping?: NonNullable<Json>
          step_id: number
          updated_at?: string
        }
        Update: {
          conversation_context?: string
          created_at?: string
          crm_message_template?: string | null
          delay_minutes?: number | null
          id?: never
          id_situacao?: number | null
          is_active?: boolean
          media_url?: string | null
          meta_template_language?: string
          meta_template_name?: string
          metadata?: NonNullable<Json>
          parameter_mapping?: NonNullable<Json>
          step_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "followup_variants_v2_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "followup_steps_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_admin_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          after_data: NonNullable<Json>
          before_data: Json | null
          created_at: string
          id: string
          id_empresa: number
          resource: string
          resource_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          after_data: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa: number
          resource: string
          resource_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          after_data?: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa?: number
          resource?: string
          resource_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_admin_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_admin_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_admin_permissions: {
        Row: {
          company_profile: boolean
          crm_user_id: string
          development_commercial: boolean
          development_description: boolean
          development_location: boolean
          id_empresa: number
          revision: number
        }
        ComputedFields: never
        Insert: {
          company_profile?: boolean
          crm_user_id: string
          development_commercial?: boolean
          development_description?: boolean
          development_location?: boolean
          id_empresa: number
          revision?: number
        }
        Update: {
          company_profile?: boolean
          crm_user_id?: string
          development_commercial?: boolean
          development_description?: boolean
          development_location?: boolean
          id_empresa?: number
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "hub_admin_permissions_crm_user_id_id_empresa_fkey"
            columns: ["crm_user_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "hub_admin_permissions_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_anapro_portfolios: {
        Row: {
          company_id: number
          manager_uid: string
          phone: string | null
          records: NonNullable<Json>
          revision: number
          source_date: string | null
          teams: NonNullable<Json>
          weekly: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: number
          manager_uid: string
          phone?: string | null
          records?: NonNullable<Json>
          revision?: number
          source_date?: string | null
          teams?: NonNullable<Json>
          weekly?: boolean
        }
        Update: {
          company_id?: number
          manager_uid?: string
          phone?: string | null
          records?: NonNullable<Json>
          revision?: number
          source_date?: string | null
          teams?: NonNullable<Json>
          weekly?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "hub_anapro_portfolios_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_company_modules: {
        Row: {
          atendimento_ia: boolean
          crm: boolean
          id_empresa: number
          revision: number
        }
        ComputedFields: never
        Insert: {
          atendimento_ia?: boolean
          crm?: boolean
          id_empresa: number
          revision?: number
        }
        Update: {
          atendimento_ia?: boolean
          crm?: boolean
          id_empresa?: number
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "hub_company_modules_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_sales_distributions: {
        Row: {
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          id_empresa: number
          opportunity_id: string
          origin: string
          queue_id: string
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          id_empresa: number
          opportunity_id: string
          origin?: string
          queue_id: string
          request_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          id_empresa?: number
          opportunity_id?: string
          origin?: string
          queue_id?: string
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_sales_distributions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_sales_distributions_opportunity_id_id_empresa_fkey"
            columns: ["opportunity_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_opportunities"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "hub_sales_distributions_queue_id_id_empresa_fkey"
            columns: ["queue_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "hub_sales_queues"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      hub_sales_offers: {
        Row: {
          created_at: string
          distribution_id: string
          expires_at: string
          id: string
          id_empresa: number
          member_id: string
          opportunity_title: string
          resolved_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distribution_id: string
          expires_at: string
          id?: string
          id_empresa: number
          member_id: string
          opportunity_title: string
          resolved_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          distribution_id?: string
          expires_at?: string
          id?: string
          id_empresa?: number
          member_id?: string
          opportunity_title?: string
          resolved_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_sales_offers_distribution_id_id_empresa_fkey"
            columns: ["distribution_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "hub_sales_distributions"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "hub_sales_offers_member_id_id_empresa_fkey"
            columns: ["member_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      hub_sales_queue_events: {
        Row: {
          actor_id: string
          after_data: NonNullable<Json>
          before_data: Json | null
          created_at: string
          id: string
          id_empresa: number
          queue_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after_data: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa: number
          queue_id: string
        }
        Update: {
          actor_id?: string
          after_data?: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa?: number
          queue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_sales_queue_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_sales_queue_events_queue_id_id_empresa_fkey"
            columns: ["queue_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "hub_sales_queues"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      hub_sales_queue_members: {
        Row: {
          id_empresa: number
          member_id: string
          paused: boolean
          position: number
          queue_id: string
        }
        ComputedFields: never
        Insert: {
          id_empresa: number
          member_id: string
          paused?: boolean
          position: number
          queue_id: string
        }
        Update: {
          id_empresa?: number
          member_id?: string
          paused?: boolean
          position?: number
          queue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_sales_queue_members_member_id_id_empresa_fkey"
            columns: ["member_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id", "id_empresa"]
          },
          {
            foreignKeyName: "hub_sales_queue_members_queue_id_id_empresa_fkey"
            columns: ["queue_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "hub_sales_queues"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      hub_sales_queues: {
        Row: {
          active: boolean
          created_at: string
          creation_payload: NonNullable<Json>
          cursor_position: number
          destination_funnel_id: number | null
          development_id: number | null
          ends_at: string
          id: string
          id_empresa: number
          name: string
          priority: number
          request_id: string
          revision: number
          routing_creation_payload: Json | null
          schedule_enabled: boolean
          starts_at: string
          timeout_minutes: number
          timezone: string
          trigger_qualified: boolean
          trigger_stage_ids: number[]
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          creation_payload: NonNullable<Json>
          cursor_position?: number
          destination_funnel_id?: number | null
          development_id?: number | null
          ends_at?: string
          id?: string
          id_empresa: number
          name: string
          priority?: number
          request_id: string
          revision?: number
          routing_creation_payload?: Json | null
          schedule_enabled?: boolean
          starts_at?: string
          timeout_minutes: number
          timezone?: string
          trigger_qualified?: boolean
          trigger_stage_ids?: number[]
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          created_at?: string
          creation_payload?: NonNullable<Json>
          cursor_position?: number
          destination_funnel_id?: number | null
          development_id?: number | null
          ends_at?: string
          id?: string
          id_empresa?: number
          name?: string
          priority?: number
          request_id?: string
          revision?: number
          routing_creation_payload?: Json | null
          schedule_enabled?: boolean
          starts_at?: string
          timeout_minutes?: number
          timezone?: string
          trigger_qualified?: boolean
          trigger_stage_ids?: number[]
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "hub_sales_queues_destination_funnel_id_fkey"
            columns: ["destination_funnel_id"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_sales_queues_development_id_fkey"
            columns: ["development_id"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_sales_queues_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_secretary_notices: {
        Row: {
          body: string
          channel: string
          code: string
          created_at: string
          id: string
          id_empresa: number
          member_id: string
          offer_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          code: string
          created_at?: string
          id?: string
          id_empresa: number
          member_id: string
          offer_id: string
        }
        Update: {
          body?: string
          channel?: string
          code?: string
          created_at?: string
          id?: string
          id_empresa?: number
          member_id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_secretary_notices_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_secretary_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_secretary_notices_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: true
            referencedRelation: "hub_sales_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_secretary_responses: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          id_empresa: number
          member_id: string
          notice_id: string | null
          request_id: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          id?: string
          id_empresa: number
          member_id: string
          notice_id?: string | null
          request_id: string
          result: NonNullable<Json>
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          id_empresa?: number
          member_id?: string
          notice_id?: string | null
          request_id?: string
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "hub_secretary_responses_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_secretary_responses_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_secretary_responses_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "hub_secretary_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_task_events: {
        Row: {
          actor_id: string
          actor_name: string
          after_data: NonNullable<Json>
          before_data: Json | null
          created_at: string
          id: string
          id_empresa: number
          kind: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          actor_name: string
          after_data: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa: number
          kind: string
          task_id: string
        }
        Update: {
          actor_id?: string
          actor_name?: string
          after_data?: NonNullable<Json>
          before_data?: Json | null
          created_at?: string
          id?: string
          id_empresa?: number
          kind?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_task_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_task_events_task_id_id_empresa_fkey"
            columns: ["task_id", "id_empresa"]
            isOneToOne: false
            referencedRelation: "crm_lead_tasks"
            referencedColumns: ["id", "id_empresa"]
          },
        ]
      }
      hub_whatsapp_channels: {
        Row: {
          auto_send: boolean
          created_at: string
          enabled: boolean
          id_empresa: number
          inbound_verified_at: string | null
          instance: string
          kp_notices_enabled: boolean
          last_dispatch_at: string | null
          provider: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          auto_send?: boolean
          created_at?: string
          enabled?: boolean
          id_empresa: number
          inbound_verified_at?: string | null
          instance: string
          kp_notices_enabled?: boolean
          last_dispatch_at?: string | null
          provider?: string
          revision?: number
        }
        Update: {
          auto_send?: boolean
          created_at?: string
          enabled?: boolean
          id_empresa?: number
          inbound_verified_at?: string | null
          instance?: string
          kp_notices_enabled?: boolean
          last_dispatch_at?: string | null
          provider?: string
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "hub_whatsapp_channels_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_whatsapp_outbox: {
        Row: {
          attempts: number
          available_at: string
          claimed_at: string | null
          created_at: string
          id: string
          id_empresa: number
          lease: string | null
          member_id: string
          notice_id: string
          provider_id: string | null
          reason: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at?: string
          claimed_at?: string | null
          created_at?: string
          id?: string
          id_empresa: number
          lease?: string | null
          member_id: string
          notice_id: string
          provider_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          available_at?: string
          claimed_at?: string | null
          created_at?: string
          id?: string
          id_empresa?: number
          lease?: string | null
          member_id?: string
          notice_id?: string
          provider_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_whatsapp_outbox_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "hub_whatsapp_channels"
            referencedColumns: ["id_empresa"]
          },
          {
            foreignKeyName: "hub_whatsapp_outbox_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_whatsapp_outbox_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: true
            referencedRelation: "hub_secretary_notices"
            referencedColumns: ["id"]
          },
        ]
      }
      imagens: {
        Row: {
          created_at: string | null
          descricao: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          id_imagem: string
          nome: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descricao?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa: number
          id_imagem: string
          nome?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          descricao?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          id_imagem?: string
          nome?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "imagens_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imagens_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      integracao_tokens: {
        Row: {
          created_at: string
          id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          token: string
        }
        Update: {
          created_at?: string
          id?: string
          token?: string
        }
        Relationships: []
      }
      jmf_ativacao_temp: {
        Row: {
          atendido_em: string | null
          created_at: string
          crm_provider: string | null
          email: string | null
          empreendimento: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number | null
          last_error: string | null
          nome: string | null
          numero: string | null
          processed_at: string | null
          status: string | null
          tentativas: number | null
        }
        ComputedFields: never
        Insert: {
          atendido_em?: string | null
          created_at?: string
          crm_provider?: string | null
          email?: string | null
          empreendimento?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          last_error?: string | null
          nome?: string | null
          numero?: string | null
          processed_at?: string | null
          status?: string | null
          tentativas?: number | null
        }
        Update: {
          atendido_em?: string | null
          created_at?: string
          crm_provider?: string | null
          email?: string | null
          empreendimento?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number | null
          last_error?: string | null
          nome?: string | null
          numero?: string | null
          processed_at?: string | null
          status?: string | null
          tentativas?: number | null
        }
        Relationships: []
      }
      lead: {
        Row: {
          atendimento_humano: boolean | null
          atendimento_humano_desde: string | null
          ativacao: boolean | null
          conversation_key: string | null
          created_at: string | null
          crm_assigned_to: string | null
          crm_stage_id: number | null
          email: string | null
          empreendimento_em_foco_id: number | null
          empreendimento_em_foco_nome: string | null
          etapa_conversa: number | null
          feedback: string | null
          id: number
          id_crm: string | null
          id_empreendimento: number | null
          id_empresa: number
          ig_conta_id: string | null
          interesse: number | null
          interesse_comercial: boolean
          last_mesage: string | null
          last_message_timestamp: string | null
          lead_quente: boolean | null
          legacy_conversation_key: string | null
          loft_cliente_id: string | null
          loft_id_negociacao: string | null
          nome: string
          numero: string | null
          qtd_interacoes: number | null
          qualificacao_message_id: string | null
          qualificacao_motivo: string | null
          qualificado: number | null
          qualification_changed_at: string | null
          qualification_evaluated_at: string | null
          qualification_started_at: string | null
          rd_client_id: string | null
          rd_deal_id: string | null
          status: string | null
          status_history: string | null
          tipo_agendamento: string | null
          tipo_negociacao: string
          ult_message: string | null
          updated_at: string | null
          wa_conversation_assigned_at: string | null
          wa_conversation_assigned_to: string | null
          wa_identity_id: string | null
          wa_parent_user_id: string | null
          wa_user_id: string | null
          wa_username: string | null
        }
        ComputedFields: never
        Insert: {
          atendimento_humano?: boolean | null
          atendimento_humano_desde?: string | null
          ativacao?: boolean | null
          conversation_key?: string | null
          created_at?: string | null
          crm_assigned_to?: string | null
          crm_stage_id?: number | null
          email?: string | null
          empreendimento_em_foco_id?: number | null
          empreendimento_em_foco_nome?: string | null
          etapa_conversa?: number | null
          feedback?: string | null
          id?: number
          id_crm?: string | null
          id_empreendimento?: number | null
          id_empresa: number
          ig_conta_id?: string | null
          interesse?: number | null
          interesse_comercial?: boolean
          last_mesage?: string | null
          last_message_timestamp?: string | null
          lead_quente?: boolean | null
          legacy_conversation_key?: string | null
          loft_cliente_id?: string | null
          loft_id_negociacao?: string | null
          nome: string
          numero?: string | null
          qtd_interacoes?: number | null
          qualificacao_message_id?: string | null
          qualificacao_motivo?: string | null
          qualificado?: number | null
          qualification_changed_at?: string | null
          qualification_evaluated_at?: string | null
          qualification_started_at?: string | null
          rd_client_id?: string | null
          rd_deal_id?: string | null
          status?: string | null
          status_history?: string | null
          tipo_agendamento?: string | null
          tipo_negociacao?: string
          ult_message?: string | null
          updated_at?: string | null
          wa_conversation_assigned_at?: string | null
          wa_conversation_assigned_to?: string | null
          wa_identity_id?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Update: {
          atendimento_humano?: boolean | null
          atendimento_humano_desde?: string | null
          ativacao?: boolean | null
          conversation_key?: string | null
          created_at?: string | null
          crm_assigned_to?: string | null
          crm_stage_id?: number | null
          email?: string | null
          empreendimento_em_foco_id?: number | null
          empreendimento_em_foco_nome?: string | null
          etapa_conversa?: number | null
          feedback?: string | null
          id?: number
          id_crm?: string | null
          id_empreendimento?: number | null
          id_empresa?: number
          ig_conta_id?: string | null
          interesse?: number | null
          interesse_comercial?: boolean
          last_mesage?: string | null
          last_message_timestamp?: string | null
          lead_quente?: boolean | null
          legacy_conversation_key?: string | null
          loft_cliente_id?: string | null
          loft_id_negociacao?: string | null
          nome?: string
          numero?: string | null
          qtd_interacoes?: number | null
          qualificacao_message_id?: string | null
          qualificacao_motivo?: string | null
          qualificado?: number | null
          qualification_changed_at?: string | null
          qualification_evaluated_at?: string | null
          qualification_started_at?: string | null
          rd_client_id?: string | null
          rd_deal_id?: string | null
          status?: string | null
          status_history?: string | null
          tipo_agendamento?: string | null
          tipo_negociacao?: string
          ult_message?: string | null
          updated_at?: string | null
          wa_conversation_assigned_at?: string | null
          wa_conversation_assigned_to?: string | null
          wa_identity_id?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_crm_assigned_to_fkey"
            columns: ["crm_assigned_to"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_crm_stage_id_fkey"
            columns: ["crm_stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_interesse_fkey"
            columns: ["interesse"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_wa_conversation_assigned_to_fkey"
            columns: ["wa_conversation_assigned_to"]
            isOneToOne: false
            referencedRelation: "crm_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      leads_backfill_control: {
        Row: {
          process_date: string
          processed_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          process_date: string
          processed_count?: number
          updated_at?: string
        }
        Update: {
          process_date?: string
          processed_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      leads_cv: {
        Row: {
          atendido_em: string | null
          crm_provider: string | null
          cv_lead_id: string | null
          data_cadastro_cv: string | null
          email: string | null
          id: number
          id_empreendimento: number | null
          id_empreendimento_cv: number | null
          id_empresa: number | null
          importado_em: string | null
          last_error: string | null
          nome: string | null
          status: string | null
          telefone: string | null
          tentativas: number | null
          ultima_conversao: string | null
        }
        ComputedFields: never
        Insert: {
          atendido_em?: string | null
          crm_provider?: string | null
          cv_lead_id?: string | null
          data_cadastro_cv?: string | null
          email?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empreendimento_cv?: number | null
          id_empresa?: number | null
          importado_em?: string | null
          last_error?: string | null
          nome?: string | null
          status?: string | null
          telefone?: string | null
          tentativas?: number | null
          ultima_conversao?: string | null
        }
        Update: {
          atendido_em?: string | null
          crm_provider?: string | null
          cv_lead_id?: string | null
          data_cadastro_cv?: string | null
          email?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empreendimento_cv?: number | null
          id_empresa?: number | null
          importado_em?: string | null
          last_error?: string | null
          nome?: string | null
          status?: string | null
          telefone?: string | null
          tentativas?: number | null
          ultima_conversao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_cv_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_cv_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      loft_steps: {
        Row: {
          contato_feito: string | null
          created_at: string
          id: number
          id_empresa: number | null
          respondeu: string | null
          visita_agendada: string | null
        }
        ComputedFields: never
        Insert: {
          contato_feito?: string | null
          created_at?: string
          id?: number
          id_empresa?: number | null
          respondeu?: string | null
          visita_agendada?: string | null
        }
        Update: {
          contato_feito?: string | null
          created_at?: string
          id?: number
          id_empresa?: number | null
          respondeu?: string | null
          visita_agendada?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loft_steps_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      metricas_tags_crm: {
        Row: {
          atendimento_ia: number
          cliente_respondeu: number
          crm: string
          id: number
          id_empresa: number
          inserido_em: string
          perdido: number
          total_leads_unicos: number
          visita_agendada: number
        }
        ComputedFields: never
        Insert: {
          atendimento_ia?: number
          cliente_respondeu?: number
          crm: string
          id?: number
          id_empresa: number
          inserido_em?: string
          perdido?: number
          total_leads_unicos?: number
          visita_agendada?: number
        }
        Update: {
          atendimento_ia?: number
          cliente_respondeu?: number
          crm?: string
          id?: number
          id_empresa?: number
          inserido_em?: string
          perdido?: number
          total_leads_unicos?: number
          visita_agendada?: number
        }
        Relationships: [
          {
            foreignKeyName: "metricas_tags_crm_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      n8n_chat_analises: {
        Row: {
          analise: NonNullable<Json>
          conversa_fim: string | null
          conversa_inicio: string | null
          created_at: string | null
          id: number
          id_empresa: number
          numero_cliente: string
          processado_relatorio: boolean | null
          total_mensagens: number | null
        }
        ComputedFields: never
        Insert: {
          analise: NonNullable<Json>
          conversa_fim?: string | null
          conversa_inicio?: string | null
          created_at?: string | null
          id?: number
          id_empresa: number
          numero_cliente: string
          processado_relatorio?: boolean | null
          total_mensagens?: number | null
        }
        Update: {
          analise?: NonNullable<Json>
          conversa_fim?: string | null
          conversa_inicio?: string | null
          created_at?: string | null
          id?: number
          id_empresa?: number
          numero_cliente?: string
          processado_relatorio?: boolean | null
          total_mensagens?: number | null
        }
        Relationships: []
      }
      n8n_chat_conversas: {
        Row: {
          conversation_key: string | null
          created_at: string
          id: number
          id_empresa: number | null
          legacy_conversation_key: string | null
          message: Json | null
          numero: string | null
          telefone: string | null
          time: string | null
          type: string | null
          wa_identity_id: string | null
          wa_message_id: string | null
          wa_user_id: string | null
          wa_username: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_key?: string | null
          created_at?: string
          id?: number
          id_empresa?: number | null
          legacy_conversation_key?: string | null
          message?: Json | null
          numero?: string | null
          telefone?: string | null
          time?: string | null
          type?: string | null
          wa_identity_id?: string | null
          wa_message_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Update: {
          conversation_key?: string | null
          created_at?: string
          id?: number
          id_empresa?: number | null
          legacy_conversation_key?: string | null
          message?: Json | null
          numero?: string | null
          telefone?: string | null
          time?: string | null
          type?: string | null
          wa_identity_id?: string | null
          wa_message_id?: string | null
          wa_user_id?: string | null
          wa_username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "n8n_chat_conversas_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "n8n_chat_conversas_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "n8n_chat_conversas_wa_message_id_fkey"
            columns: ["wa_message_id"]
            isOneToOne: true
            referencedRelation: "wa_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      n8n_relatorios_consolidados: {
        Row: {
          criado_em: string | null
          id: number
          id_empresa: number
          periodo_fim: string | null
          periodo_inicio: string | null
          relatorio: NonNullable<Json>
          total_conversas: number | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string | null
          id?: number
          id_empresa: number
          periodo_fim?: string | null
          periodo_inicio?: string | null
          relatorio: NonNullable<Json>
          total_conversas?: number | null
        }
        Update: {
          criado_em?: string | null
          id?: number
          id_empresa?: number
          periodo_fim?: string | null
          periodo_inicio?: string | null
          relatorio?: NonNullable<Json>
          total_conversas?: number | null
        }
        Relationships: []
      }
      prompt: {
        Row: {
          created_at: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          node: string | null
          prompt: string | null
          prompt_backup: string | null
          prompt_user: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa: number
          node?: string | null
          prompt?: string | null
          prompt_backup?: string | null
          prompt_user?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          id_empreendimento?: number | null
          id_empresa?: number
          node?: string | null
          prompt?: string | null
          prompt_backup?: string | null
          prompt_user?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prompt_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt_especifico: {
        Row: {
          created_at: string | null
          id: number
          id_empresa: number
          node: string
          nome_empresa: string | null
          prompt: string
          prompt_backup: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          id_empresa: number
          node: string
          nome_empresa?: string | null
          prompt: string
          prompt_backup?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          id?: number
          id_empresa?: number
          node?: string
          nome_empresa?: string | null
          prompt?: string
          prompt_backup?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prompt_especifico_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      rd_steps: {
        Row: {
          atendimento_corretor: string | null
          contato_feito: string | null
          duplicado: string | null
          empresa_id: number
          followup1: string | null
          followup2: string | null
          followup3: string | null
          followup4: string | null
          id: number
          id_empreendimento: number | null
          lead_quente: string | null
          motivo_perda_sem_interesse: string | null
          perdido_ia: string | null
          respondeu: string | null
          sem_contato: string | null
          visita_agendada: string | null
        }
        ComputedFields: never
        Insert: {
          atendimento_corretor?: string | null
          contato_feito?: string | null
          duplicado?: string | null
          empresa_id: number
          followup1?: string | null
          followup2?: string | null
          followup3?: string | null
          followup4?: string | null
          id?: number
          id_empreendimento?: number | null
          lead_quente?: string | null
          motivo_perda_sem_interesse?: string | null
          perdido_ia?: string | null
          respondeu?: string | null
          sem_contato?: string | null
          visita_agendada?: string | null
        }
        Update: {
          atendimento_corretor?: string | null
          contato_feito?: string | null
          duplicado?: string | null
          empresa_id?: number
          followup1?: string | null
          followup2?: string | null
          followup3?: string | null
          followup4?: string | null
          id?: number
          id_empreendimento?: number | null
          lead_quente?: string | null
          motivo_perda_sem_interesse?: string | null
          perdido_ia?: string | null
          respondeu?: string | null
          sem_contato?: string | null
          visita_agendada?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rd_steps_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rd_steps_id_empreendimento_fkey"
            columns: ["id_empreendimento"]
            isOneToOne: false
            referencedRelation: "empreendimento"
            referencedColumns: ["id"]
          },
        ]
      }
      steps_cv_crm: {
        Row: {
          atendimento_corretor: string | null
          base: number | null
          contacted: number | null
          followup1: number | null
          followup2: number | null
          followup3: number | null
          followup4: number | null
          ia_lost: number | null
          id: number
          id_empresa: number | null
          lost: number | null
          quente: number | null
          responded: number | null
          scheduled: number | null
          send_to_human: number | null
        }
        ComputedFields: never
        Insert: {
          atendimento_corretor?: string | null
          base?: number | null
          contacted?: number | null
          followup1?: number | null
          followup2?: number | null
          followup3?: number | null
          followup4?: number | null
          ia_lost?: number | null
          id?: number
          id_empresa?: number | null
          lost?: number | null
          quente?: number | null
          responded?: number | null
          scheduled?: number | null
          send_to_human?: number | null
        }
        Update: {
          atendimento_corretor?: string | null
          base?: number | null
          contacted?: number | null
          followup1?: number | null
          followup2?: number | null
          followup3?: number | null
          followup4?: number | null
          ia_lost?: number | null
          id?: number
          id_empresa?: number | null
          lost?: number | null
          quente?: number | null
          responded?: number | null
          scheduled?: number | null
          send_to_human?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "steps_cv_crm_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_contact_identities: {
        Row: {
          business_phone_number_id: string | null
          conversation_key: string | null
          created_at: string
          crm_lead_id: number | null
          display_name: string | null
          first_seen_at: string
          id: string
          id_empresa: number
          last_seen_at: string
          lead_id: number | null
          legacy_conversation_key: string | null
          raw: NonNullable<Json>
          telefone: string | null
          updated_at: string
          username: string | null
          wa_parent_user_id: string | null
          wa_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_phone_number_id?: string | null
          conversation_key?: string | null
          created_at?: string
          crm_lead_id?: number | null
          display_name?: string | null
          first_seen_at?: string
          id?: string
          id_empresa: number
          last_seen_at?: string
          lead_id?: number | null
          legacy_conversation_key?: string | null
          raw?: NonNullable<Json>
          telefone?: string | null
          updated_at?: string
          username?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
        }
        Update: {
          business_phone_number_id?: string | null
          conversation_key?: string | null
          created_at?: string
          crm_lead_id?: number | null
          display_name?: string | null
          first_seen_at?: string
          id?: string
          id_empresa?: number
          last_seen_at?: string
          lead_id?: number | null
          legacy_conversation_key?: string | null
          raw?: NonNullable<Json>
          telefone?: string | null
          updated_at?: string
          username?: string | null
          wa_parent_user_id?: string | null
          wa_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wa_contact_identities_crm_lead_id_fkey"
            columns: ["crm_lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_contact_identities_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_contact_identities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_contact_identity_aliases: {
        Row: {
          created_at: string
          first_seen_at: string
          id: string
          id_empresa: number
          is_current: boolean
          last_seen_at: string
          raw: NonNullable<Json>
          updated_at: string
          wa_identity_id: string
          wa_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_seen_at?: string
          id?: string
          id_empresa: number
          is_current?: boolean
          last_seen_at?: string
          raw?: NonNullable<Json>
          updated_at?: string
          wa_identity_id: string
          wa_user_id: string
        }
        Update: {
          created_at?: string
          first_seen_at?: string
          id?: string
          id_empresa?: number
          is_current?: boolean
          last_seen_at?: string
          raw?: NonNullable<Json>
          updated_at?: string
          wa_identity_id?: string
          wa_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_contact_identity_aliases_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_contact_identity_aliases_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_crm_sync_queue: {
        Row: {
          action: string
          attempts: number
          available_at: string | null
          blocked_reason: string | null
          created_at: string
          external_id: string | null
          id: string
          id_empresa: number
          last_attempt_at: string | null
          last_error: string | null
          lead_id: number
          locked_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          status: string
          updated_at: string
          wa_identity_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          attempts?: number
          available_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          id_empresa: number
          last_attempt_at?: string | null
          last_error?: string | null
          lead_id: number
          locked_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider: string
          status?: string
          updated_at?: string
          wa_identity_id?: string | null
        }
        Update: {
          action?: string
          attempts?: number
          available_at?: string | null
          blocked_reason?: string | null
          created_at?: string
          external_id?: string | null
          id?: string
          id_empresa?: number
          last_attempt_at?: string | null
          last_error?: string | null
          lead_id?: number
          locked_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          status?: string
          updated_at?: string
          wa_identity_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wa_crm_sync_queue_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_crm_sync_queue_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_crm_sync_queue_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_marketing_cooldown_events: {
        Row: {
          id_empresa: number | null
          occurred_at: string
          phone_number_id: string
          recipient_key: string
          source_key: string
        }
        ComputedFields: never
        Insert: {
          id_empresa?: number | null
          occurred_at: string
          phone_number_id: string
          recipient_key: string
          source_key: string
        }
        Update: {
          id_empresa?: number | null
          occurred_at?: string
          phone_number_id?: string
          recipient_key?: string
          source_key?: string
        }
        Relationships: []
      }
      wa_marketing_opt_outs: {
        Row: {
          error_code: string
          first_seen_at: string
          id_empresa: number | null
          last_seen_at: string
          phone_number_id: string
          recipient_key: string
          source_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          error_code?: string
          first_seen_at: string
          id_empresa?: number | null
          last_seen_at: string
          phone_number_id: string
          recipient_key: string
          source_message_id?: string | null
        }
        Update: {
          error_code?: string
          first_seen_at?: string
          id_empresa?: number | null
          last_seen_at?: string
          phone_number_id?: string
          recipient_key?: string
          source_message_id?: string | null
        }
        Relationships: []
      }
      wa_message_status_events: {
        Row: {
          conversation: NonNullable<Json>
          created_at: string
          dedupe_key: string
          error_code: string | null
          error_message: string | null
          hub_execution_id: string | null
          id: string
          message_id: string
          phone_number_id: string
          pricing: NonNullable<Json>
          raw: NonNullable<Json>
          recipient_id: string | null
          status: string
          timestamp_meta: string | null
        }
        ComputedFields: never
        Insert: {
          conversation?: NonNullable<Json>
          created_at?: string
          dedupe_key: string
          error_code?: string | null
          error_message?: string | null
          hub_execution_id?: string | null
          id?: string
          message_id: string
          phone_number_id: string
          pricing?: NonNullable<Json>
          raw?: NonNullable<Json>
          recipient_id?: string | null
          status: string
          timestamp_meta?: string | null
        }
        Update: {
          conversation?: NonNullable<Json>
          created_at?: string
          dedupe_key?: string
          error_code?: string | null
          error_message?: string | null
          hub_execution_id?: string | null
          id?: string
          message_id?: string
          phone_number_id?: string
          pricing?: NonNullable<Json>
          raw?: NonNullable<Json>
          recipient_id?: string | null
          status?: string
          timestamp_meta?: string | null
        }
        Relationships: []
      }
      wa_messages: {
        Row: {
          client_message_id: string | null
          contact_name: string | null
          conversation_key: string | null
          created_at: string
          crm_entity_id: string | null
          crm_entity_type: string | null
          crm_provider: string | null
          crm_sync_error: string | null
          crm_sync_status: string | null
          crm_synced_at: string | null
          delivered_at: string | null
          direction: string
          error_code: string | null
          error_message: string | null
          failed_at: string | null
          from_user_id: string | null
          from_username: string | null
          from_wa_id: string | null
          id: string
          legacy_conversation_key: string | null
          message_id: string | null
          phone_number_id: string
          raw: NonNullable<Json>
          read_at: string | null
          sent_at: string | null
          status_current: string | null
          status_last_at: string | null
          template_language: string | null
          template_name: string | null
          template_namespace: string | null
          template_variables: NonNullable<Json>
          tenant_id: number | null
          text_body: string | null
          timestamp_meta: string | null
          to_user_id: string | null
          to_username: string | null
          to_wa_id: string | null
          type: string | null
          updated_at: string
          wa_identity_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_message_id?: string | null
          contact_name?: string | null
          conversation_key?: string | null
          created_at?: string
          crm_entity_id?: string | null
          crm_entity_type?: string | null
          crm_provider?: string | null
          crm_sync_error?: string | null
          crm_sync_status?: string | null
          crm_synced_at?: string | null
          delivered_at?: string | null
          direction: string
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          from_user_id?: string | null
          from_username?: string | null
          from_wa_id?: string | null
          id?: string
          legacy_conversation_key?: string | null
          message_id?: string | null
          phone_number_id: string
          raw?: NonNullable<Json>
          read_at?: string | null
          sent_at?: string | null
          status_current?: string | null
          status_last_at?: string | null
          template_language?: string | null
          template_name?: string | null
          template_namespace?: string | null
          template_variables?: NonNullable<Json>
          tenant_id?: number | null
          text_body?: string | null
          timestamp_meta?: string | null
          to_user_id?: string | null
          to_username?: string | null
          to_wa_id?: string | null
          type?: string | null
          updated_at?: string
          wa_identity_id?: string | null
        }
        Update: {
          client_message_id?: string | null
          contact_name?: string | null
          conversation_key?: string | null
          created_at?: string
          crm_entity_id?: string | null
          crm_entity_type?: string | null
          crm_provider?: string | null
          crm_sync_error?: string | null
          crm_sync_status?: string | null
          crm_synced_at?: string | null
          delivered_at?: string | null
          direction?: string
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          from_user_id?: string | null
          from_username?: string | null
          from_wa_id?: string | null
          id?: string
          legacy_conversation_key?: string | null
          message_id?: string | null
          phone_number_id?: string
          raw?: NonNullable<Json>
          read_at?: string | null
          sent_at?: string | null
          status_current?: string | null
          status_last_at?: string | null
          template_language?: string | null
          template_name?: string | null
          template_namespace?: string | null
          template_variables?: NonNullable<Json>
          tenant_id?: number | null
          text_body?: string | null
          timestamp_meta?: string | null
          to_user_id?: string | null
          to_username?: string | null
          to_wa_id?: string | null
          type?: string | null
          updated_at?: string
          wa_identity_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wa_messages_wa_identity_id_fkey"
            columns: ["wa_identity_id"]
            isOneToOne: false
            referencedRelation: "wa_contact_identities"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_webhook_events: {
        Row: {
          attempts: number
          dedupe_key: string
          id: number
          kind: string | null
          phone_number_id: string | null
          process_error: string | null
          processed_at: string | null
          raw: Json | null
          received_at: string
          waba_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          dedupe_key: string
          id?: number
          kind?: string | null
          phone_number_id?: string | null
          process_error?: string | null
          processed_at?: string | null
          raw?: Json | null
          received_at?: string
          waba_entry_id?: string | null
        }
        Update: {
          attempts?: number
          dedupe_key?: string
          id?: number
          kind?: string | null
          phone_number_id?: string | null
          process_error?: string | null
          processed_at?: string | null
          raw?: Json | null
          received_at?: string
          waba_entry_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      ai_usage_priced: {
        Row: {
          attribution_status: string | null
          cached_tokens: number | null
          collected_at: string | null
          cost_max_usd: number | null
          cost_min_usd: number | null
          environment: string | null
          event_key: string | null
          execution_id: string | null
          id_empresa: number | null
          input_tokens: number | null
          model: string | null
          model_source: string | null
          node_id: string | null
          node_name: string | null
          occurred_at: string | null
          operation: string | null
          output_tokens: number | null
          provider: string | null
          rate_source: string | null
          request_id: string | null
          run_index: number | null
          usage_status: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_execution_id_fkey"
            columns: ["execution_id"]
            isOneToOne: false
            referencedRelation: "ai_cost_execution_queue"
            referencedColumns: ["execution_id"]
          },
          {
            foreignKeyName: "ai_usage_events_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_events_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "ai_cost_sources"
            referencedColumns: ["workflow_id"]
          },
        ]
      }
      crm_meta_connections_monitor: {
        Row: {
          active: boolean | null
          connected_at: string | null
          health_status: string | null
          id: string | null
          id_empresa: number | null
          last_error: string | null
          last_health_check_at: string | null
          token_data_access_expires_at: string | null
          token_expires_at: string | null
          token_last_validated_at: string | null
          token_validation_error: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          connected_at?: string | null
          health_status?: string | null
          id?: string | null
          id_empresa?: number | null
          last_error?: string | null
          last_health_check_at?: string | null
          token_data_access_expires_at?: string | null
          token_expires_at?: string | null
          token_last_validated_at?: string | null
          token_validation_error?: string | null
        }
        Update: {
          active?: boolean | null
          connected_at?: string | null
          health_status?: string | null
          id?: string | null
          id_empresa?: number | null
          last_error?: string | null
          last_health_check_at?: string | null
          token_data_access_expires_at?: string | null
          token_expires_at?: string | null
          token_last_validated_at?: string | null
          token_validation_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_meta_connections_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: true
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_meta_recovery_alerts_monitor: {
        Row: {
          company_name: string | null
          created_at: string | null
          details: Json | null
          id: string | null
          id_empresa: number | null
          message: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      followup_context_route_current_v2: {
        Row: {
          accepted_special_followups: number | null
          action: string | null
          classifier_version: string | null
          context: string | null
          created_at: string | null
          decision_id: number | null
          effective_outcome: string | null
          effective_reason: string | null
          enrollment_id: number | null
          id_empresa: number | null
          is_latest_decision: boolean | null
          lead_id: number | null
          meta_template_language: string | null
          meta_template_name: string | null
          outcome: string | null
          preview_only: boolean | null
          proposed_at: string | null
          reason: string | null
          replaced_step_order: number | null
          route_id: number | null
          sequence_id: number | null
          simulation_snapshot: Json | null
          source_message_at: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "followup_context_route_simulations_v2_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: true
            referencedRelation: "followup_context_decisions_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "followup_enrollments_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_id_empresa_fkey"
            columns: ["id_empresa"]
            isOneToOne: false
            referencedRelation: "empresa_dados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "lead"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "followup_context_template_routes_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "followup_context_route_simulations_v2_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "followup_sequences_v2"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      hub_qualification_inbox: { Args: Record<PropertyKey, never>; Returns: Json }
      hub_recover_qualification_silently: { Args: { p_job: string }; Returns: undefined }
      hub_recover_qualification_with_alert: { Args: { p_job: string }; Returns: undefined }
      accept_followup_attempt_v2: {
        Args: {
          p_attempt_id: number
          p_meta_message_id: string
          p_meta_response?: Json
        }
        Returns: Json
      }
      activate_followup_sequence_v2: {
        Args: { p_sequence_id: number }
        Returns: Json
      }
      ai_cost_monthly_report: { Args: { p_month: string }; Returns: Json }
      ai_cost_record_execution: { Args: { p_payload: Json }; Returns: number }
      authorize_followup_test_v2: {
        Args: {
          p_expected_phone: string
          p_expires_at?: string
          p_lead_id: number
          p_sequence_id: number
          p_step_id: number
          p_variant_id: number
        }
        Returns: Json
      }
      cancel_followup_dispatch_by_crm_guard_v2: {
        Args: {
          p_details?: Json
          p_dispatch_id: number
          p_reason: string
          p_worker_id: string
        }
        Returns: Json
      }
      cancel_visit_safe: {
        Args: { p_company: number; p_development?: number; p_lead: number }
        Returns: Json
      }
      claim_authorized_followup_test_crm_event_v2: {
        Args: {
          p_authorization_id: string
          p_event_id: number
          p_worker_id: string
        }
        Returns: {
          attempt_id: number
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          crm_provider: string | null
          crm_stage_id: string | null
          dispatch_id: number
          event_type: string
          id: number
          id_empresa: number
          last_error: string | null
          lead_id: number
          message_body: string
          metadata: NonNullable<Json>
          processed_at: string | null
          status: string
          subject: string
          updated_at: string
          wa_message_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "followup_crm_events_v2"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_authorized_followup_test_v2: {
        Args: { p_authorization_id: string; p_worker_id: string }
        Returns: {
          cancellation_reason: string | null
          claimed_at: string | null
          claimed_by: string | null
          completed_at: string | null
          context_snapshot: NonNullable<Json>
          conversation_context: string
          created_at: string
          delivered_at: string | null
          dry_run: boolean
          enrollment_id: number | null
          failed_at: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          idempotency_key: string
          lead_id: number
          rendered_crm_message: string | null
          scheduled_at: string
          sent_to_meta_at: string | null
          sequence_id: number
          status: string
          step_id: number
          updated_at: string
          variant_id: number
        }[]
        SetofOptions: {
          from: "*"
          to: "followup_dispatches_v2"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_followup_completion_events_v2: {
        Args: { p_limit?: number; p_worker_id: string }
        Returns: {
          attempts: number
          claimed_at: string | null
          claimed_by: string | null
          classification: string
          created_at: string
          enrollment_id: number | null
          final_dispatch_id: number
          id: number
          id_empresa: number
          last_error: string | null
          lead_id: number
          max_attempts: number
          payload_snapshot: NonNullable<Json>
          policy_id: number
          processed_at: string | null
          scheduled_at: string
          sequence_id: number
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "followup_completion_events_v2"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_followup_crm_events_v2: {
        Args: { p_limit?: number; p_worker_id: string }
        Returns: {
          attempt_id: number
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          crm_provider: string | null
          crm_stage_id: string | null
          dispatch_id: number
          event_type: string
          id: number
          id_empresa: number
          last_error: string | null
          lead_id: number
          message_body: string
          metadata: NonNullable<Json>
          processed_at: string | null
          status: string
          subject: string
          updated_at: string
          wa_message_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "followup_crm_events_v2"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_followup_dispatches_v2: {
        Args: { p_limit?: number; p_worker_id: string }
        Returns: {
          cancellation_reason: string | null
          claimed_at: string | null
          claimed_by: string | null
          completed_at: string | null
          context_snapshot: NonNullable<Json>
          conversation_context: string
          created_at: string
          delivered_at: string | null
          dry_run: boolean
          enrollment_id: number | null
          failed_at: string | null
          id: number
          id_empreendimento: number | null
          id_empresa: number
          idempotency_key: string
          lead_id: number
          rendered_crm_message: string | null
          scheduled_at: string
          sent_to_meta_at: string | null
          sequence_id: number
          status: string
          step_id: number
          updated_at: string
          variant_id: number
        }[]
        SetofOptions: {
          from: "*"
          to: "followup_dispatches_v2"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      clara_web_inference_claim: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      clara_web_inference_create: { Args: { p_payload: Json }; Returns: Json }
      commercial_followup_block_reason: {
        Args: { p_company: number; p_lead: number }
        Returns: string
      }
      commercial_followup_context: {
        Args: { p_company: number; p_lead: number; p_legacy_context: string }
        Returns: string
      }
      commercial_followup_prepare_payload: {
        Args: { p_attempt: number; p_dispatch: number; p_worker: string }
        Returns: Json
      }
      commercial_hub_fields: {
        Args: { p_company: number; p_lead: number }
        Returns: Json
      }
      commercial_qualification_apply: {
        Args: {
          p_company: number
          p_lead: number
          p_result: Json
          p_revision: number
        }
        Returns: Json
      }
      commercial_qualification_context: {
        Args: {
          p_at: string
          p_company: number
          p_lead: number
          p_message: string
          p_text: string
        }
        Returns: Json
      }
      commercial_reset_lead: {
        Args: { p_company: number; p_phone: string; p_user: string }
        Returns: Json
      }
      commercial_schedule_context: {
        Args: {
          p_company: number
          p_from?: string
          p_lead: number
          p_limit?: number
        }
        Returns: Json
      }
      commercial_schedule_manage: {
        Args: {
          p_action: string
          p_booking: number
          p_company: number
          p_day: string
          p_lead: number
          p_request: string
          p_revision: number
          p_time: string
        }
        Returns: Json
      }
      commercial_schedule_options: {
        Args: {
          p_company: number
          p_from?: string
          p_lead: number
          p_period?: string
        }
        Returns: Json
      }
      commercial_slot_allowed: {
        Args: { p_company: number; p_start: string }
        Returns: boolean
      }
      complete_followup_completion_event_v2: {
        Args: {
          p_error?: string
          p_event_id: number
          p_retryable?: boolean
          p_success: boolean
          p_worker_id: string
        }
        Returns: Json
      }
      complete_followup_crm_event_v2: {
        Args: {
          p_error?: string
          p_event_id: number
          p_success: boolean
          p_worker_id: string
        }
        Returns: Json
      }
      crm_assert_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      crm_assignee_belongs_to_empresa: {
        Args: { p_crm_user_id: string; p_id_empresa: number }
        Returns: boolean
      }
      crm_can_access_lead: { Args: { p_lead_id: number }; Returns: boolean }
      hub_update_user_scope: {
        Args: { p_actor: string; p_target: string; p_name: string; p_email: string; p_role: string; p_primary: number | null; p_companies: number[] }
        Returns: undefined
      }
      crm_can_manage_empresa: {
        Args: { p_id_empresa: number }
        Returns: boolean
      }
      crm_claim_external_dispatch_jobs: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          created_at: string
          crm_lead_id: number
          id: string
          id_empresa: number
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          payload: NonNullable<Json>
          processed_at: string | null
          scheduled_at: string
          status: string
          trigger_reference: string | null
          trigger_type: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "crm_external_dispatch_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      crm_current_empresa_id: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      crm_current_role: { Args: Record<PropertyKey, never>; Returns: string }
      crm_current_user_id: { Args: Record<PropertyKey, never>; Returns: string }
      crm_empreendimento_belongs_to_empresa: {
        Args: { p_id_empreendimento: number; p_id_empresa: number }
        Returns: boolean
      }
      crm_enqueue_external_dispatch: {
        Args: {
          p_crm_lead_id: number
          p_id_empresa: number
          p_max_attempts?: number
          p_payload?: Json
          p_scheduled_at: string
          p_trigger_reference?: string
          p_trigger_type?: string
        }
        Returns: {
          attempts: number
          created_at: string
          crm_lead_id: number
          id: string
          id_empresa: number
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          payload: NonNullable<Json>
          processed_at: string | null
          scheduled_at: string
          status: string
          trigger_reference: string | null
          trigger_type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "crm_external_dispatch_queue"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      crm_enqueue_fila_lead_if_enabled: {
        Args: {
          p_crm_lead_id: number
          p_id_empreendimento: number
          p_id_empresa: number
        }
        Returns: undefined
      }
      crm_ensure_operational_lead_for_whatsapp_reentry: {
        Args: {
          p_crm_lead_id: number
          p_observed_at?: string
          p_phone?: string
        }
        Returns: number
      }
      crm_extract_attribution_value: {
        Args: { p_keys: string[]; p_raw_data: Json }
        Returns: string
      }
      crm_find_lead_by_phone_alias: {
        Args: { p_id_empresa: number; p_phone: string }
        Returns: number
      }
      crm_generate_hub_access_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      crm_get_allowed_empresas: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      crm_get_lead_attribution: {
        Args: { p_lead_id: number }
        Returns: {
          capture_type: string
          created_at: string
          gclid: string
          landing_page_url: string
          meta_ad_name: string
          meta_adset_name: string
          meta_campaign_name: string
          meta_enriched_at: string
          meta_form_id: string
          meta_page_id: string
          meta_platform: string
          referrer_url: string
          source_type: string
          utm_campaign: string
          utm_content: string
          utm_medium: string
          utm_source: string
          utm_term: string
        }[]
      }
      crm_get_my_empresa: { Args: Record<PropertyKey, never>; Returns: number }
      crm_get_my_id: { Args: Record<PropertyKey, never>; Returns: string }
      crm_get_my_role: { Args: Record<PropertyKey, never>; Returns: string }
      crm_get_or_create_ai_user: {
        Args: { p_id_empresa: number }
        Returns: string
      }
      crm_global_custom_field_archive: {
        Args: { p_id: number }
        Returns: undefined
      }
      crm_global_custom_field_create: {
        Args: {
          p_nome: string
          p_obrigatorio: boolean
          p_opcoes: string[]
          p_tipo: string
        }
        Returns: number
      }
      crm_global_custom_field_update: {
        Args: {
          p_id: number
          p_nome: string
          p_obrigatorio: boolean
          p_opcoes: string[]
        }
        Returns: undefined
      }
      crm_global_custom_fields_reorder: {
        Args: { p_ids: number[] }
        Returns: undefined
      }
      crm_global_funnel_rename: { Args: { p_nome: string }; Returns: undefined }
      crm_global_stage_create: { Args: { p_nome: string }; Returns: number }
      crm_global_stage_delete: { Args: { p_id: number }; Returns: undefined }
      crm_global_stage_update: {
        Args: { p_id: number; p_nome: string }
        Returns: undefined
      }
      crm_global_stages_reorder: {
        Args: { p_ids: number[] }
        Returns: undefined
      }
      crm_global_tag_create: {
        Args: { p_cor?: string; p_nome: string }
        Returns: number
      }
      crm_global_tag_delete: { Args: { p_id: number }; Returns: undefined }
      crm_global_tag_update: {
        Args: { p_cor: string; p_id: number; p_nome: string }
        Returns: undefined
      }
      crm_hub_conversation_messages: {
        Args: { p_lead_id: number }
        Returns: {
          created_at: string
          id: number
          message: Json
          numero: string
          time: string
          type: string
        }[]
      }
      crm_ingest_meta_lead: {
        Args: {
          p_crm_assigned_to: string
          p_crm_stage_id: number
          p_email: string
          p_form_id: string
          p_id_empreendimento: number
          p_id_empresa: number
          p_lead_id_meta: string
          p_nome: string
          p_observacoes: string
          p_origem: string
          p_raw_data: Json
          p_telefone: string
        }
        Returns: {
          created_lead_id: number
          was_inserted: boolean
        }[]
      }
      crm_ingest_meta_lead_exact_v1: {
        Args: {
          p_crm_assigned_to: string
          p_crm_stage_id: number
          p_email: string
          p_form_id: string
          p_id_empreendimento: number
          p_id_empresa: number
          p_lead_id_meta: string
          p_nome: string
          p_observacoes: string
          p_origem: string
          p_raw_data: Json
          p_telefone: string
        }
        Returns: {
          created_lead_id: number
          was_inserted: boolean
        }[]
      }
      crm_ingest_site_lead: {
        Args: {
          p_email?: string
          p_external_id?: string
          p_id_empreendimento: number
          p_id_empresa: number
          p_nome: string
          p_observacoes?: string
          p_origem?: string
          p_raw_data?: Json
          p_source_id: string
          p_telefone: string
        }
        Returns: {
          event_id: string
          inserted: boolean
          lead_id: number
        }[]
      }
      crm_lead_assignee_options: {
        Args: { p_id_empresa: number }
        Returns: {
          id: string
          nome: string
        }[]
      }
      crm_normalize_lead_origin: {
        Args: { p_modulo?: string; p_origem: string }
        Returns: string
      }
      crm_pause_ai_attendance: {
        Args: { p_lead_id: number }
        Returns: undefined
      }
      crm_phone_match_key: { Args: { p_phone: string }; Returns: string }
      crm_prepare_qualified_dispatch: {
        Args: { p_job_id: string }
        Returns: Json
      }
      crm_preserve_qualified_attendance: {
        Args: {
          p_company: number
          p_crm_lead: number
          p_external_id: string
          p_job_id: string
          p_provider: string
        }
        Returns: Json
      }
      crm_process_next_prospeccao_leads: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          action: string
          crm_lead_id: number
          error: string
          staging_id: number
        }[]
      }
      crm_public_lead_history: {
        Args: { p_codigo: string; p_lead_ref: string }
        Returns: Json
      }
      crm_qualified_continuation_receipt: {
        Args: { p_company: number; p_crm_lead: number }
        Returns: Json
      }
      crm_record_lead_attribution: {
        Args: {
          p_crm_lead_id: number
          p_fbclid?: string
          p_gbraid?: string
          p_gclid?: string
          p_id_empresa: number
          p_landing_page_url?: string
          p_meta_ad_id?: string
          p_meta_adset_id?: string
          p_meta_campaign_id?: string
          p_meta_form_id?: string
          p_meta_leadgen_id?: string
          p_meta_page_id?: string
          p_raw_data?: Json
          p_referrer_url?: string
          p_source_id?: string
          p_source_type: string
          p_user_agent?: string
          p_utm_ad?: string
          p_utm_adgroup?: string
          p_utm_campaign?: string
          p_utm_content?: string
          p_utm_id?: string
          p_utm_medium?: string
          p_utm_source?: string
          p_utm_term?: string
          p_wbraid?: string
        }
        Returns: string
      }
      crm_reporting_authorize: {
        Args: { p_hash: string }
        Returns: {
          empresa_ids: number[]
          integration_id: string
          rate_allowed: boolean
        }[]
      }
      crm_reporting_lead_page: {
        Args: {
          p_before?: number
          p_empresa: number
          p_end: string
          p_limit?: number
          p_start: string
        }
        Returns: Json
      }
      crm_resolve_c2s_routing: {
        Args: {
          p_crm_lead_id?: number
          p_id_empreendimento?: number
          p_id_empresa: number
          p_legacy_lead_id?: number
        }
        Returns: Json
      }
      crm_seed_default_stages: {
        Args: { p_id_empresa: number }
        Returns: undefined
      }
      crm_seed_default_tags: {
        Args: { p_id_empresa: number }
        Returns: undefined
      }
      crm_stage_belongs_to_empresa: {
        Args: { p_id_empresa: number; p_stage_id: number }
        Returns: boolean
      }
      crm_sync_company_global_config: {
        Args: { p_id_empresa: number }
        Returns: undefined
      }
      crm_sync_company_global_custom_fields: {
        Args: { p_id_empresa: number }
        Returns: undefined
      }
      crm_sync_lead_qualification: {
        Args: { p_company: number; p_lead: number; p_message_id: string }
        Returns: Json
      }
      crm_whatsapp_conversation_messages: {
        Args: { p_before_id?: number; p_lead_id: number; p_limit?: number }
        Returns: {
          created_at: string
          id: number
          message: Json
          numero: string
          time: string
          type: string
        }[]
      }
      crm_whatsapp_conversation_messages_v2: {
        Args: { p_before_id?: number; p_lead_id: number; p_limit?: number }
        Returns: {
          created_at: string
          delivery_status: string
          direction: string
          error_code: string
          error_message: string
          id: number
          message: Json
          numero: string
          source: string
          time: string
          transport_message_id: string
          type: string
        }[]
      }
      crm_whatsapp_conversation_windows: {
        Args: { p_id_empresa: number; p_lead_ids?: number[] }
        Returns: {
          last_inbound_at: string
          lead_id: number
          window_expires_at: string
          window_open: boolean
        }[]
      }
      crm_whatsapp_list_conversations: {
        Args: {
          p_id_empresa: number
          p_limit?: number
          p_offset?: number
          p_only_human?: boolean
          p_search?: string
        }
        Returns: {
          assigned_at: string
          assigned_name: string
          assigned_to: string
          atendimento_humano: boolean
          atendimento_humano_desde: string
          conversation_key: string
          display_name: string
          id_crm: string
          id_empresa: number
          last_message: string
          last_message_at: string
          lead_id: number
          legacy_conversation_key: string
          nome: string
          status: string
          telefone: string
          total_count: number
          wa_identity_id: string
          wa_user_id: string
          wa_username: string
        }[]
      }
      crm_whatsapp_list_conversations_v2: {
        Args: {
          p_id_empreendimento?: number
          p_id_empresa: number
          p_limit?: number
          p_offset?: number
          p_only_human?: boolean
          p_search?: string
        }
        Returns: {
          assigned_at: string
          assigned_name: string
          assigned_to: string
          atendimento_humano: boolean
          atendimento_humano_desde: string
          conversation_key: string
          display_name: string
          id_crm: string
          id_empresa: number
          last_message: string
          last_message_at: string
          lead_id: number
          legacy_conversation_key: string
          nome: string
          status: string
          telefone: string
          total_count: number
          wa_identity_id: string
          wa_user_id: string
          wa_username: string
        }[]
      }
      crm_whatsapp_set_conversation_attendance: {
        Args: { p_enabled: boolean; p_force?: boolean; p_lead_id: number }
        Returns: {
          assigned_at: string
          assigned_name: string
          assigned_to: string
          atendimento_humano: boolean
          atendimento_humano_desde: string
          id_empresa: number
          lead_id: number
        }[]
      }
      ctwa_claim_enrichment: {
        Args: Record<PropertyKey, never>
        Returns: {
          ad_id: string
          id_empresa: number
          lease: string
        }[]
      }
      ctwa_finish_enrichment: {
        Args: {
          p_ad: string
          p_company: number
          p_details?: Json
          p_error?: string
          p_lease: string
        }
        Returns: boolean
      }
      enqueue_authorized_followup_test_v2: {
        Args: { p_authorization_id: string }
        Returns: Json
      }
      enqueue_climbe_initial_message_once: {
        Args: {
          p_card: string
          p_company: number
          p_execution: string
          p_project: number
        }
        Returns: Json
      }
      enqueue_cv_initial_message_once: {
        Args: { p_company: number; p_crm_lead: string; p_project: number }
        Returns: Json
      }
      enqueue_followup_crm_event_v2: {
        Args: { p_attempt_id: number; p_event_type: string }
        Returns: Json
      }
      enqueue_followup_dispatches_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: Json
      }
      fail_followup_attempt_v2: {
        Args: {
          p_attempt_id: number
          p_error_code: string
          p_error_message: string
          p_meta_response?: Json
          p_retryable?: boolean
        }
        Returns: Json
      }
      fair_live_followup_candidates_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          audience_scope: string
          conversation_context: string
          crm_message_template: string
          effective_project_id: number
          eligibility_reason: string
          eligible_at: string
          id_empresa: number
          id_situacao: number
          last_message_at: string
          lead_id: number
          lead_id_crm: string
          lead_nome: string
          lead_telefone: string
          media_url: string
          meta_template_language: string
          meta_template_name: string
          parameter_mapping: Json
          sequence_id: number
          sequence_name: string
          step_id: number
          step_order: number
          variant_id: number
        }[]
      }
      followup_context_v2: {
        Args: { p_qtd_interacoes: number; p_status: string }
        Returns: string
      }
      followup_crm_pre_send_context_v2: {
        Args: { p_dispatch_id: number; p_worker_id: string }
        Returns: Json
      }
      followup_dispatch_validation_v2: {
        Args: { p_dispatch_id: number }
        Returns: string
      }
      followup_engine_mode_v2: {
        Args: { p_id_empresa: number }
        Returns: string
      }
      followup_semantic_dispatch_validation_v2: {
        Args: { p_dispatch_id: number; p_now?: string }
        Returns: string
      }
      followup_sequence_readiness_v2: {
        Args: { p_sequence_id: number }
        Returns: Json
      }
      followup_try_timestamptz_v2: {
        Args: { p_value: string }
        Returns: string
      }
      followup_within_send_window_v2: {
        Args: {
          p_instant?: string
          p_timezone: string
          p_window_end: string
          p_window_start: string
        }
        Returns: boolean
      }
      get_analises_para_relatorio: {
        Args: { p_id_empresa?: number }
        Returns: {
          analises: Json
          data_fim: string
          data_inicio: string
          id_empresa: number
          ids_analises: number[]
          total_conversas: number
        }[]
      }
      get_conversas_para_analise:
        | {
            Args: { dias_atras?: number; min_msgs?: number }
            Returns: {
              fim: string
              id_empresa: number
              inicio: string
              mensagens: Json
              numero_cliente: string
              total_msgs: number
            }[]
          }
        | {
            Args: { p_id_empresa: number }
            Returns: {
              fim: string
              id_empresa: number
              inicio: string
              mensagens: Json
              numero_cliente: string
              total_msgs: number
            }[]
          }
      get_cron_job_runs: {
        Args: { p_limit?: number }
        Returns: {
          command: string
          database: string
          end_time: string
          job_pid: number
          jobid: number
          return_message: string
          runid: number
          start_time: string
          status: string
          username: string
        }[]
      }
      get_cron_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          command: string
          database: string
          jobid: number
          jobname: string
          nodename: string
          nodeport: number
          schedule: string
          username: string
        }[]
      }
      get_empreendimento: {
        Args: { p_id_empresa: number }
        Returns: {
          area_lazer: string
          condicao: string
          diferenciais_condominio: string
          diferenciais_imovel: string
          endereco_visita: string
          google_maps_link: string
          id: number
          incorporadora: string
          localizacao: string
          metragem: string
          nome: string
          numero_vagas: string
          outras_info: string
          prazo_entrega: string
          preco: string
          primeira_mensagem: string
          redes_sociais: string
          site: string
          status: string
          tipo: string
          tipologia: string
        }[]
      }
      get_empresa_by_cvcrm_tenant: {
        Args: { p_tenant: string }
        Returns: {
          cv_crm_url_db: string
          cv_norm: string
          empresa_id: number
          match_mode: string
          tenant_in: string
          tenant_norm: string
        }[]
      }
      get_external_qualification_settings: {
        Args: { p_company: number }
        Returns: Json
      }
      get_full_schema_info: { Args: Record<PropertyKey, never>; Returns: Json }
      gloria_conciliacao: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      gloria_leads_por_empreendimento: {
        Args: { p_mes: string }
        Returns: Json
      }
      hub_add_conversation_lead_tag: {
        Args: {
          p_company: number
          p_contact: number
          p_lead: number
          p_name: string
          p_tag: number
        }
        Returns: number
      }
      hub_anapro_weekly: {
        Args: {
          p_job?: string
          p_lease?: string
          p_provider?: string
          p_state?: string
          p_token: string
        }
        Returns: Json
      }
      hub_bulk_leads: {
        Args: {
          p_action: string
          p_company_id: number
          p_rows: Json
          p_value: string
        }
        Returns: number
      }
      hub_commercial_config: { Args: { p_company_id: number }; Returns: Json }
      hub_commercial_tags: { Args: { p_company_id: number }; Returns: Json }
      hub_company_catalog: { Args: Record<PropertyKey, never>; Returns: Json }
      hub_create_contact_opportunity: {
        Args: {
          p_assigned_to: string
          p_company_id: number
          p_email: string
          p_funnel_id: number
          p_name: string
          p_phone: string
          p_request_id: string
        }
        Returns: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          creation_origin: string
          funnel_id: number
          id: string
          id_empresa: number
          lead_id: number
          module: string
          request_id: string
          stage_id: number
          title: string
          updated_at: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "crm_opportunities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_create_opportunity: {
        Args: {
          p_assigned_to: string
          p_company_id: number
          p_funnel_id: number
          p_lead_id: number
          p_request_id: string
          p_title: string
        }
        Returns: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          creation_origin: string
          funnel_id: number
          id: string
          id_empresa: number
          lead_id: number
          module: string
          request_id: string
          stage_id: number
          title: string
          updated_at: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "crm_opportunities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_delivery_finalize: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      hub_delivery_lookup: {
        Args: {
          p_actor: string
          p_body: Json
          p_company: number
          p_lead: number
          p_request: string
        }
        Returns: Json
      }
      hub_delivery_receipt: {
        Args: { p_id: string; p_receipt: Json; p_token: string }
        Returns: undefined
      }
      hub_delivery_reserve: {
        Args: {
          p_actor: string
          p_body: Json
          p_company: number
          p_lead: number
          p_request: string
        }
        Returns: Json
      }
      hub_dispatch_internal_crm: {
        Args: { p_company_id: number; p_kind?: string; p_lead_id: number }
        Returns: Json
      }
      hub_edit_contact: {
        Args: {
          p_company_id: number
          p_development_id: number
          p_email: string
          p_expected_updated_at: string
          p_id: number
          p_name: string
          p_owner_id: string
          p_phone: string
          p_stage_id: number
        }
        Returns: {
          conversation_key: string | null
          created_at: string | null
          crm_assigned_to: string | null
          crm_stage_id: number | null
          email: string | null
          feedback: string | null
          historico_token: string
          id: number
          id_empreendimento: number | null
          id_empresa: number
          interesse_comercial: boolean
          lead_id: number | null
          lead_quente: boolean | null
          legacy_conversation_key: string | null
          loft_cliente_id: string | null
          loft_id_negociacao: string | null
          nome: string
          observacoes: string | null
          origem: string
          qualificado: number | null
          qualification_dispatch_started_at: string | null
          rd_client_id: string | null
          rd_deal_id: string | null
          status: string | null
          tags: string[] | null
          telefone: string
          tipo_negociacao: string
          tipo_negociacao_origem: string | null
          updated_at: string | null
          wa_identity_id: string | null
          wa_parent_user_id: string | null
          wa_user_id: string | null
          wa_username: string | null
        }
        SetofOptions: {
          from: "*"
          to: "crm_leads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_enqueue_sales: {
        Args: { p_opportunity: string; p_queue: string; p_request_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          id_empresa: number
          opportunity_id: string
          origin: string
          queue_id: string
          request_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hub_sales_distributions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_export_leads: {
        Args: { p_company_id: number; p_filters: Json }
        Returns: Json
      }
      hub_get_allowed_empresas: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      hub_get_company_modules: { Args: { p_company_id: number }; Returns: Json }
      hub_import_leads: {
        Args: { p_commit?: boolean; p_company_id: number; p_rows: Json }
        Returns: Json
      }
      hub_integration_overview: { Args: { p_company: number }; Returns: Json }
      hub_kp_funnel_counts: {
        Args: {
          p_company_id: number
          p_date_from: string
          p_date_to: string
          p_project_id?: number
          p_type?: string
        }
        Returns: Json
      }
      hub_kp_notice_seen: { Args: { p_id: string }; Returns: boolean }
      hub_kp_notices: { Args: Record<PropertyKey, never>; Returns: Json }
      hub_lead_directory_metadata: {
        Args: { p_company_id: number }
        Returns: Json
      }
      hub_list_contacts: {
        Args: {
          p_company_id: number
          p_development_id?: number
          p_from?: string
          p_funnel_id?: number
          p_owner_id?: string
          p_page?: number
          p_search?: string
          p_size?: number
          p_stage_id?: number
          p_status?: string
          p_tag_id?: number
          p_to?: string
        }
        Returns: Json
      }
      hub_move_opportunity: {
        Args: { p_expected_version: number; p_id: string; p_stage_id: number }
        Returns: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          creation_origin: string
          funnel_id: number
          id: string
          id_empresa: number
          lead_id: number
          module: string
          request_id: string
          stage_id: number
          title: string
          updated_at: string
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "crm_opportunities"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_native_conversation_attendance: {
        Args: {
          p_company: number
          p_contact: number
          p_enabled: boolean
          p_force?: boolean
        }
        Returns: Json
      }
      hub_native_conversation_context: {
        Args: { p_company: number; p_contact: number }
        Returns: Json
      }
      hub_native_conversation_messages: {
        Args: {
          p_before?: number
          p_company: number
          p_contact: number
          p_limit?: number
        }
        Returns: Json
      }
      hub_pause_prospect_followups: {
        Args: { p_company: number; p_lead: number }
        Returns: Json
      }
      hub_pause_queue_member: {
        Args: { p_member: string; p_paused: boolean; p_queue: string }
        Returns: undefined
      }
      hub_process_sales_distribution: {
        Args: { p_cancel?: boolean; p_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          id_empresa: number
          opportunity_id: string
          origin: string
          queue_id: string
          request_id: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "hub_sales_distributions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_prospect_followup_indicators: {
        Args: { p_company: number; p_leads: number[] }
        Returns: {
          lead_id: number
          next_due_at: string
          next_step: number
        }[]
      }
      hub_push_service: {
        Args: { p_action: string; p_data?: Json }
        Returns: Json
      }
      hub_record_wa_status: {
        Args: {
          p_dedupe_key: string
          p_error_code: string
          p_error_message: string
          p_execution_id: string
          p_message_id: string
          p_phone_number_id: string
          p_raw: Json
          p_recipient_id: string
          p_status: string
          p_timestamp_meta: string
        }
        Returns: Json
      }
      hub_register_company: {
        Args: {
          p_crm: boolean
          p_existing_id: number
          p_ia: boolean
          p_name: string
          p_request_id: string
        }
        Returns: number
      }
      hub_release_rejected_template: {
        Args: { p_id: string; p_token: string }
        Returns: undefined
      }
      hub_rename_crm_lead: {
        Args: { p_company: number; p_contact: number; p_name: string }
        Returns: undefined
      }
      hub_request_secretary_dispatch: {
        Args: { p_company_id: number }
        Returns: number
      }
      hub_respond_sales_offer: {
        Args: { p_action: string; p_offer: string }
        Returns: Json
      }
      hub_resume_prospect_followups: {
        Args: {
          p_company: number
          p_generation?: number
          p_lead: number
          p_request?: string
          p_start?: string
        }
        Returns: Json
      }
      hub_sales_queue_overview: {
        Args: { p_company_id: number }
        Returns: Json
      }
      hub_save_commercial_definition: {
        Args: {
          p_company_id: number
          p_data: Json
          p_id: number
          p_kind: string
          p_revision: number
        }
        Returns: undefined
      }
      hub_save_commercial_tag: {
        Args: {
          p_active: boolean
          p_color: string
          p_company_id: number
          p_description: string
          p_id: number
          p_name: string
          p_revision: number
        }
        Returns: number
      }
      hub_save_company_profile: {
        Args: {
          p_company_id: number
          p_expected_revision: number
          p_patch: Json
        }
        Returns: Json
      }
      hub_save_configuration: {
        Args: {
          p_company_id: number
          p_data: Json
          p_id: number
          p_kind: string
          p_revision: number
        }
        Returns: Json
      }
      hub_save_crm_connection: {
        Args: {
          p_company: number
          p_provider: string
          p_revision: string
          p_values: Json
        }
        Returns: Json
      }
      hub_save_custom_values: {
        Args: {
          p_company_id: number
          p_expected_updated_at: string
          p_lead_id: number
          p_values: Json
        }
        Returns: undefined
      }
      hub_save_development: {
        Args: {
          p_company_id: number
          p_expected_revision: number
          p_id: number
          p_patch: Json
          p_request_id: string
        }
        Returns: Json
      }
      hub_save_internal_crm: {
        Args: {
          p_company_id: number
          p_destinations: Json
          p_enabled: boolean
          p_revision: number
        }
        Returns: undefined
      }
      hub_save_my_task_phone: {
        Args: { p_company_id: number; p_enabled: boolean; p_phone: string }
        Returns: undefined
      }
      hub_save_sales_queue: {
        Args: {
          p_active: boolean
          p_company_id: number
          p_id: string
          p_members: string[]
          p_name: string
          p_request_id: string
          p_revision: number
          p_timeout: number
        }
        Returns: {
          active: boolean
          created_at: string
          creation_payload: NonNullable<Json>
          cursor_position: number
          destination_funnel_id: number | null
          development_id: number | null
          ends_at: string
          id: string
          id_empresa: number
          name: string
          priority: number
          request_id: string
          revision: number
          routing_creation_payload: Json | null
          schedule_enabled: boolean
          starts_at: string
          timeout_minutes: number
          timezone: string
          trigger_qualified: boolean
          trigger_stage_ids: number[]
          weekdays: number[]
        }
        SetofOptions: {
          from: "*"
          to: "hub_sales_queues"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_save_sales_queue_v2: {
        Args: {
          p_active: boolean
          p_company_id: number
          p_id: string
          p_members: string[]
          p_name: string
          p_request_id: string
          p_revision: number
          p_rules: Json
          p_timeout: number
        }
        Returns: {
          active: boolean
          created_at: string
          creation_payload: NonNullable<Json>
          cursor_position: number
          destination_funnel_id: number | null
          development_id: number | null
          ends_at: string
          id: string
          id_empresa: number
          name: string
          priority: number
          request_id: string
          revision: number
          routing_creation_payload: Json | null
          schedule_enabled: boolean
          starts_at: string
          timeout_minutes: number
          timezone: string
          trigger_qualified: boolean
          trigger_stage_ids: number[]
          weekdays: number[]
        }
        SetofOptions: {
          from: "*"
          to: "hub_sales_queues"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_save_secretary: {
        Args: {
          p_api_key: string
          p_base_url: string
          p_company_id: number
          p_enabled: boolean
          p_instance: string
          p_provider: string
          p_revision: number
        }
        Returns: Json
      }
      hub_save_secretary_recipient: {
        Args: {
          p_company_id: number
          p_enabled: boolean
          p_member: string
          p_phone: string
        }
        Returns: undefined
      }
      hub_save_task: {
        Args: {
          p_assigned_to: string
          p_company_id: number
          p_description: string
          p_due_at: string
          p_expected_revision: number
          p_lead_id: number
          p_opportunity_id: string
          p_priority: string
          p_request_id: string
          p_status: string
          p_task_id: string
          p_title: string
        }
        Returns: Json
      }
      hub_save_task_v2: {
        Args: {
          p_assigned_to: string
          p_company_id: number
          p_description: string
          p_due_at: string
          p_expected_revision: number
          p_lead_id: number
          p_opportunity_id: string
          p_priority: string
          p_reminder_minutes: number
          p_request_id: string
          p_status: string
          p_task_id: string
          p_title: string
          p_type: string
        }
        Returns: Json
      }
      hub_secretary_call: {
        Args: {
          p_args: Json
          p_kind: string
          p_operation: string
          p_token: string
        }
        Returns: Json
      }
      hub_secretary_runtime: {
        Args: { p_kind: string; p_token: string }
        Returns: Json
      }
      hub_secretary_settings: { Args: { p_company_id: number }; Returns: Json }
      hub_secretary_webhook_setup: {
        Args: { p_company_id: number }
        Returns: Json
      }
      hub_set_admin_permissions: {
        Args: {
          p_company_id: number
          p_expected_revision: number
          p_permissions: Json
          p_user_id: string
        }
        Returns: {
          company_profile: boolean
          crm_user_id: string
          development_commercial: boolean
          development_description: boolean
          development_location: boolean
          id_empresa: number
          revision: number
        }
        SetofOptions: {
          from: "*"
          to: "hub_admin_permissions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_set_company_modules: {
        Args: {
          p_company_id: number
          p_crm: boolean
          p_expected_revision: number
          p_ia: boolean
        }
        Returns: {
          atendimento_ia: boolean
          crm: boolean
          id_empresa: number
          revision: number
        }
        SetofOptions: {
          from: "*"
          to: "hub_company_modules"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      hub_set_opportunity_tag: {
        Args: { p_applied: boolean; p_opportunity: string; p_tag: number }
        Returns: undefined
      }
      hub_set_secretary_automation: {
        Args: { p_company_id: number; p_enabled: boolean }
        Returns: undefined
      }
      hub_task_reminder_options: {
        Args: { p_company_id: number }
        Returns: Json
      }
      ig_followup_candidates_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          conversation_context: string
          crm_provider: string
          cv_crm_email: string
          cv_crm_token: string
          cv_crm_url: string
          eligibility_reason: string
          eligible_at: string
          fim_janela: string
          id_empreendimento: number
          id_empresa: number
          id_situacao: number
          igsid: string
          last_lead_message_at: string
          lead_id: number
          lead_id_crm: string
          lead_nome: string
          mensagem: string
          sequence_id: number
          sequence_name: string
          session_key: string
          step_id: number
          step_order: number
          variant_id: number
        }[]
      }
      import_followup_v1_config_v2: {
        Args: { p_id_empresa: number }
        Returns: Json
      }
      initial_message_send_guard: {
        Args: {
          p_company: number
          p_execution: string
          p_kind: string
          p_phone: string
          p_queue_id: number
          p_reserve?: boolean
          p_sender: string
        }
        Returns: Json
      }
      insert_wa_status_event: {
        Args: {
          p_dedupe_key: string
          p_error_code: string
          p_error_message: string
          p_message_id: string
          p_phone_number_id: string
          p_raw: Json
          p_recipient_id: string
          p_status: string
          p_timestamp_meta: string
        }
        Returns: undefined
      }
      katsuki_followup_business_hours: {
        Args: { p_at: string }
        Returns: boolean
      }
      kommo_project_acquire_lock: {
        Args: { p_company: number; p_token: string }
        Returns: boolean
      }
      kommo_project_release_lock: {
        Args: { p_company: number; p_token: string }
        Returns: undefined
      }
      kommo_project_seed_sync: {
        Args: { p_company: number }
        Returns: undefined
      }
      legacy_live_followup_candidates_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          audience_scope: string
          conversation_context: string
          crm_message_template: string
          effective_project_id: number
          eligibility_reason: string
          eligible_at: string
          id_empresa: number
          id_situacao: number
          last_message_at: string
          lead_id: number
          lead_id_crm: string
          lead_nome: string
          lead_telefone: string
          media_url: string
          meta_template_language: string
          meta_template_name: string
          parameter_mapping: Json
          sequence_id: number
          sequence_name: string
          step_id: number
          step_order: number
          variant_id: number
        }[]
      }
      live_followup_candidates_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          audience_scope: string
          conversation_context: string
          crm_message_template: string
          effective_project_id: number
          eligibility_reason: string
          eligible_at: string
          id_empresa: number
          id_situacao: number
          last_message_at: string
          lead_id: number
          lead_id_crm: string
          lead_nome: string
          lead_telefone: string
          media_url: string
          meta_template_language: string
          meta_template_name: string
          parameter_mapping: Json
          sequence_id: number
          sequence_name: string
          step_id: number
          step_order: number
          variant_id: number
        }[]
      }
      mark_followup_confirmation_timeouts_v2: {
        Args: { p_limit?: number }
        Returns: Json
      }
      meta_cost_monthly_report: { Args: { p_month: string }; Returns: Json }
      prepare_followup_attempt_v2: {
        Args: { p_dispatch_id: number; p_worker_id: string }
        Returns: Json
      }
      preview_followup_candidates_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: {
          audience_scope: string
          conversation_context: string
          crm_message_template: string
          effective_project_id: number
          eligibility_reason: string
          eligible_at: string
          id_empresa: number
          id_situacao: number
          last_message_at: string
          lead_id: number
          lead_nome: string
          lead_telefone: string
          media_url: string
          meta_template_language: string
          meta_template_name: string
          parameter_mapping: Json
          sequence_id: number
          sequence_name: string
          step_id: number
          step_order: number
          variant_id: number
        }[]
      }
      preview_followup_test_v2: {
        Args: { p_authorization_id: string }
        Returns: Json
      }
      project_followup_wa_message_to_chat_v2: {
        Args: { p_wa_message_id: string }
        Returns: boolean
      }
      purge_old_n8n_chat_conversas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reconcile_followup_attempts_v2: {
        Args: { p_limit?: number }
        Returns: Json
      }
      record_followup_context_decision_v2: {
        Args: {
          p_action: string
          p_blocked_reason: string
          p_classifier_version: string
          p_confidence: number
          p_context: string
          p_decision_snapshot: Json
          p_expires_at: string
          p_id_empresa: number
          p_lead_id: number
          p_next_eligible_at: string
          p_source_event_key: string
          p_source_message_at: string
          p_source_message_id: string
        }
        Returns: Json
      }
      render_followup_crm_message_v2: {
        Args: { p_lead_nome: string; p_template: string }
        Returns: string
      }
      resolve_followup_semantic_enforcement_v2: {
        Args: {
          p_enrollment_id: number
          p_id_empresa: number
          p_lead_id: number
          p_legacy_context: string
          p_now?: string
          p_sequence_id: number
          p_step_order: number
        }
        Returns: {
          allow_dispatch: boolean
          classifier_version: string
          is_enforced: boolean
          meta_template_language: string
          meta_template_name: string
          parameter_mapping: Json
          reason: string
          route_id: number
          semantic_action: string
          semantic_context: string
          semantic_eligible_at: string
          source_event_key: string
          use_semantic_route: boolean
        }[]
      }
      revalidate_followup_dispatch_v2: {
        Args: { p_dispatch_id: number; p_worker_id: string }
        Returns: Json
      }
      save_external_qualification_settings: {
        Args: { p_company: number; p_enabled: boolean; p_queue_id: string }
        Returns: Json
      }
      schedule_visit_safe: {
        Args: {
          p_action: string
          p_company: number
          p_day: string
          p_development: number
          p_lead: number
          p_time: string
        }
        Returns: Json
      }
      send_agendamento_reminder: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      send_followup_leads: { Args: Record<PropertyKey, never>; Returns: Json }
      set_followup_engine_mode_v2: {
        Args: { p_engine_mode: string; p_id_empresa: number }
        Returns: Json
      }
      simulate_followup_context_decision_v2: {
        Args: { p_decision_id: number }
        Returns: Json
      }
      simulate_followup_dispatches_v2: {
        Args: { p_id_empresa?: number; p_limit?: number }
        Returns: Json
      }
      skip_duplicate_jmf_reactivations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      test_attendance_followup: {
        Args: {
          p_actor?: string
          p_company_id: number
          p_confirm?: boolean
          p_crm_lead_id: string
          p_phone: string
          p_project_id: number
          p_request_id: string
          p_since: string
          p_step_order: number
        }
        Returns: Json
      }
      test_attendance_followup1: {
        Args: {
          p_actor?: string
          p_company_id: number
          p_confirm?: boolean
          p_crm_lead_id: string
          p_phone: string
          p_project_id: number
          p_request_id: string
          p_since: string
        }
        Returns: Json
      }
      test_attendance_reset: {
        Args: {
          p_actor?: string
          p_company_id: number
          p_confirm?: boolean
          p_expected_hash?: string
          p_phone: string
          p_request_id: string
        }
        Returns: Json
      }
      upsert_leads_batch: { Args: { leads_data: Json }; Returns: undefined }
      visit_available_slots: {
        Args: {
          p_company: number
          p_development: number
          p_from?: string
          p_lead?: number
          p_limit?: number
          p_time?: string
          p_until?: string
        }
        Returns: Json
      }
      wa_claim_crm_sync: {
        Args: { p_queue_id: string }
        Returns: {
          attempts: number
          claimed: boolean
          decision: string
          id_empresa: number
          lead_id: number
          provider: string
          queue_id: string
        }[]
      }
      wa_complete_crm_sync: {
        Args: {
          p_external_id: string
          p_id_empreendimento?: number
          p_id_empresa: number
          p_lead_id: number
          p_queue_id: string
          p_rd_client_id?: string
        }
        Returns: Json
      }
      wa_finalize_crm_lead_record: {
        Args: {
          p_id_crm?: string
          p_id_empreendimento?: number
          p_id_empresa: number
          p_nome?: string
          p_rd_client_id?: string
          p_telefone?: string
          p_wa_parent_user_id?: string
          p_wa_user_id?: string
          p_wa_username?: string
        }
        Returns: {
          active_session_key: string
          conversation_key: string
          created: boolean
          lead_data: Json
          lead_id: number
          legacy_conversation_key: string
          outcome: string
          telefone: string
          wa_identity_id: string
          wa_user_id: string
        }[]
      }
      wa_get_or_create_lead: {
        Args: {
          p_allow_without_phone?: boolean
          p_create_if_missing?: boolean
          p_id_crm?: string
          p_id_empreendimento?: number
          p_id_empresa: number
          p_nome?: string
          p_telefone?: string
          p_wa_user_id?: string
        }
        Returns: {
          active_session_key: string
          conversation_key: string
          created: boolean
          lead_id: number
          legacy_conversation_key: string
          outcome: string
          telefone: string
          wa_identity_id: string
          wa_user_id: string
        }[]
      }
      wa_get_or_create_lead_record: {
        Args: {
          p_allow_without_phone?: boolean
          p_create_if_missing?: boolean
          p_id_crm?: string
          p_id_empreendimento?: number
          p_id_empresa: number
          p_nome?: string
          p_telefone?: string
          p_wa_user_id?: string
        }
        Returns: {
          active_session_key: string
          conversation_key: string
          created: boolean
          lead_data: Json
          lead_id: number
          legacy_conversation_key: string
          outcome: string
          telefone: string
          wa_identity_id: string
          wa_user_id: string
        }[]
      }
      wa_marketing_cooldown_key: {
        Args: { p_recipient: string }
        Returns: string
      }
      wa_marketing_cooldown_send_guard: {
        Args: {
          p_attempt_id?: number
          p_phone_number_id: string
          p_recipient: string
        }
        Returns: boolean
      }
      wa_marketing_cooldown_until: {
        Args: {
          p_id_empresa: number
          p_phone_number_id: string
          p_recipient: string
        }
        Returns: string
      }
      wa_marketing_is_opted_out: {
        Args: {
          p_id_empresa: number
          p_phone_number_id: string
          p_recipient: string
        }
        Returns: boolean
      }
      wa_marketing_recipient_key: { Args: { p_value: string }; Returns: string }
      wa_marketing_send_guard: {
        Args: {
          p_attempt_id?: number
          p_phone_number_id: string
          p_recipient: string
        }
        Returns: boolean
      }
      wa_message_quality_summary: {
        Args: { p_period_end: string; p_period_start: string }
        Returns: {
          quality_alert: Json
        }[]
      }
      wa_prepare_crm_sync: {
        Args: {
          p_action?: string
          p_id_empresa: number
          p_lead_id: number
          p_payload?: Json
          p_provider: string
        }
        Returns: {
          action: string
          blocked_reason: string
          decision: string
          external_id: string
          lead_id: number
          provider: string
          queue_id: string
          telefone: string
          wa_identity_id: string
        }[]
      }
      wa_record_marketing_cooldown: {
        Args: {
          p_event_at: string
          p_id_empresa?: number
          p_phone_number_id: string
          p_recipient: string
          p_source_key: string
        }
        Returns: undefined
      }
      wa_record_marketing_opt_out: {
        Args: {
          p_event_at: string
          p_message_id: string
          p_phone_number_id: string
          p_recipient: string
        }
        Returns: undefined
      }
      wa_resolve_conversation_identity: {
        Args: {
          p_id_empresa: number
          p_telefone?: string
          p_wa_user_id?: string
        }
        Returns: {
          active_session_key: string
          atendimento_humano: boolean
          conversation_key: string
          crm_lead_id: number
          id_empresa: number
          lead_id: number
          legacy_conversation_key: string
          resolution_source: string
          telefone: string
          wa_identity_id: string
          wa_parent_user_id: string
          wa_user_id: string
          wa_username: string
        }[]
      }
      wa_set_human_attendance: {
        Args: {
          p_enabled?: boolean
          p_id_empresa: number
          p_lead_id?: number
          p_status?: string
          p_telefone?: string
          p_wa_identity_id?: string
          p_wa_user_id?: string
        }
        Returns: {
          active_session_key: string
          atendimento_humano: boolean
          atendimento_humano_desde: string
          conversation_key: string
          id_crm: string
          id_empresa: number
          lead_id: number
          legacy_conversation_key: string
          nome: string
          numero: string
          resolution_source: string
          status: string
          wa_identity_id: string
          wa_user_id: string
        }[]
      }
      web_chat_begin: {
        Args: {
          p_empresa: number
          p_ip_hash: string
          p_kind: string
          p_request: string
          p_text: string
          p_token_hash: string
        }
        Returns: Json
      }
      web_chat_finish: {
        Args: {
          p_empresa: number
          p_lease: string
          p_reply: string
          p_request: string
          p_token_hash: string
        }
        Returns: Json
      }
      web_chat_hub_messages: {
        Args: { p_empresa: number; p_session: string }
        Returns: Json
      }
      web_chat_hub_sessions: {
        Args: { p_empresa: number; p_limit: number; p_offset: number }
        Returns: Json
      }
      web_chat_open: {
        Args: { p_empresa: number; p_ip_hash: string; p_token_hash: string }
        Returns: Json
      }
      web_chat_save_contact: {
        Args: {
          p_email: string
          p_empresa: number
          p_lease: string
          p_nome: string
          p_request: string
          p_telefone: string
          p_token_hash: string
        }
        Returns: Json
      }
      web_chat_schedule: {
        Args: {
          p_booking: number
          p_day: string
          p_empresa: number
          p_lease: string
          p_op: string
          p_period: string
          p_request: string
          p_revision: number
          p_time: string
          p_token_hash: string
        }
        Returns: Json
      }
    }
    Enums: {
      crm_task_priority: "baixa" | "normal" | "alta"
      crm_task_status:
        | "pendente"
        | "em_andamento"
        | "concluida"
        | "vencida"
        | "cancelada"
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
      crm_task_priority: ["baixa", "normal", "alta"],
      crm_task_status: [
        "pendente",
        "em_andamento",
        "concluida",
        "vencida",
        "cancelada",
      ],
    },
  },
} as const
