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
      admin_auditoria: {
        Row: {
          acao: string
          admin_id: string
          criado_em: string
          id: string
          ip: string | null
          metadata: Json | null
          relatorio_id: string | null
          unidade_id: number
          user_agent: string | null
        }
        Insert: {
          acao: string
          admin_id: string
          criado_em?: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          relatorio_id?: string | null
          unidade_id?: number
          user_agent?: string | null
        }
        Update: {
          acao?: string
          admin_id?: string
          criado_em?: string
          id?: string
          ip?: string | null
          metadata?: Json | null
          relatorio_id?: string | null
          unidade_id?: number
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_auditoria_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: false
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_auditoria_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      anexos: {
        Row: {
          caminho_storage: string
          criado_em: string
          id: string
          relatorio_id: string
          tipo_arquivo: string
        }
        Insert: {
          caminho_storage: string
          criado_em?: string
          id?: string
          relatorio_id: string
          tipo_arquivo: string
        }
        Update: {
          caminho_storage?: string
          criado_em?: string
          id?: string
          relatorio_id?: string
          tipo_arquivo?: string
        }
        Relationships: [
          {
            foreignKeyName: "anexos_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: false
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracao_unidade: {
        Row: {
          ativo: boolean
          atualizado_em: string
          cor_principal: string
          descricao: string
          email_contato: string | null
          favicon_url: string | null
          id: number
          logo_url: string | null
          nome_portal: string
          nome_unidade_curto: string
          nome_unidade_longo: string
          rodape: string
          slug: string
          subtitulo: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          cor_principal?: string
          descricao?: string
          email_contato?: string | null
          favicon_url?: string | null
          id?: number
          logo_url?: string | null
          nome_portal?: string
          nome_unidade_curto?: string
          nome_unidade_longo?: string
          rodape?: string
          slug: string
          subtitulo?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          cor_principal?: string
          descricao?: string
          email_contato?: string | null
          favicon_url?: string | null
          id?: number
          logo_url?: string | null
          nome_portal?: string
          nome_unidade_curto?: string
          nome_unidade_longo?: string
          rodape?: string
          slug?: string
          subtitulo?: string
        }
        Relationships: []
      }
      cpp_itens: {
        Row: {
          atualizado_em: string
          criado_em: string
          criado_por: string | null
          grupo: string
          hora_fim: string
          hora_inicio: string
          id: string
          nome: string
          pdf_nome: string | null
          pdf_path: string
          tamanho_bytes: number | null
          unidade_id: number
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          grupo: string
          hora_fim: string
          hora_inicio: string
          id?: string
          nome: string
          pdf_nome?: string | null
          pdf_path: string
          tamanho_bytes?: number | null
          unidade_id?: number
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          criado_por?: string | null
          grupo?: string
          hora_fim?: string
          hora_inicio?: string
          id?: string
          nome?: string
          pdf_nome?: string | null
          pdf_path?: string
          tamanho_bytes?: number | null
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "cpp_itens_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      cpp_locais: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          grupo: string
          id: string
          nome: string
          ordem: number
          unidade_id: number
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          grupo: string
          id?: string
          nome: string
          ordem?: number
          unidade_id?: number
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          grupo?: string
          id?: string
          nome?: string
          ordem?: number
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "cpp_locais_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      dejem_subtipos: {
        Row: {
          ativo: boolean
          criado_em: string
          criado_por: string | null
          id: string
          nome: string
          ordem: number
          unidade_id: number
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome: string
          ordem?: number
          unidade_id?: number
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome?: string
          ordem?: number
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "dejem_subtipos_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      distribuicao: {
        Row: {
          equipe: string | null
          grupo_equipe: string | null
          id: string
          local: string | null
          ordem: number
          relatorio_id: string
          tipo_equipe: string
          viatura: string | null
        }
        Insert: {
          equipe?: string | null
          grupo_equipe?: string | null
          id?: string
          local?: string | null
          ordem?: number
          relatorio_id: string
          tipo_equipe?: string
          viatura?: string | null
        }
        Update: {
          equipe?: string | null
          grupo_equipe?: string | null
          id?: string
          local?: string | null
          ordem?: number
          relatorio_id?: string
          tipo_equipe?: string
          viatura?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "distribuicao_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: false
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
        ]
      }
      equipe: {
        Row: {
          ausente: boolean
          id: string
          nome: string | null
          posto_graduacao: string | null
          re: string | null
          relatorio_id: string
          telefone: string | null
        }
        Insert: {
          ausente?: boolean
          id?: string
          nome?: string | null
          posto_graduacao?: string | null
          re?: string | null
          relatorio_id: string
          telefone?: string | null
        }
        Update: {
          ausente?: boolean
          id?: string
          nome?: string | null
          posto_graduacao?: string | null
          re?: string | null
          relatorio_id?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipe_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: false
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
        ]
      }
      escala_grupos: {
        Row: {
          ativo: boolean
          criado_em: string
          criado_por: string | null
          id: string
          nome: string
          ordem: number
          unidade_id: number
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome: string
          ordem?: number
          unidade_id?: number
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          criado_por?: string | null
          id?: string
          nome?: string
          ordem?: number
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "escala_grupos_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      escala_uploads_unidade: {
        Row: {
          criado_em: string
          numero_escala: string
          storage_path: string
          unidade_id: number
        }
        Insert: {
          criado_em?: string
          numero_escala: string
          storage_path: string
          unidade_id: number
        }
        Update: {
          criado_em?: string
          numero_escala?: string
          storage_path?: string
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "escala_uploads_unidade_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas: {
        Row: {
          codigo: string
          criado_em: string
          enviado_em: string
          enviado_por: string | null
          grupo_id: string | null
          id: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes: number | null
          tipo: string | null
          unidade_id: number
        }
        Insert: {
          codigo: string
          criado_em?: string
          enviado_em?: string
          enviado_por?: string | null
          grupo_id?: string | null
          id?: string
          nome_arquivo: string
          storage_path: string
          tamanho_bytes?: number | null
          tipo?: string | null
          unidade_id?: number
        }
        Update: {
          codigo?: string
          criado_em?: string
          enviado_em?: string
          enviado_por?: string | null
          grupo_id?: string | null
          id?: string
          nome_arquivo?: string
          storage_path?: string
          tamanho_bytes?: number | null
          tipo?: string | null
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "escalas_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "escala_grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalas_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      escalas_parse_log: {
        Row: {
          arquivo_nome: string | null
          codigo: string | null
          created_at: string
          detalhes: Json | null
          escala_id: string | null
          id: string
          quantidade_esperada: number | null
          quantidade_extraida: number
          revisado: boolean
          revisado_em: string | null
          revisado_por: string | null
          status: string
          unidade_id: number
        }
        Insert: {
          arquivo_nome?: string | null
          codigo?: string | null
          created_at?: string
          detalhes?: Json | null
          escala_id?: string | null
          id?: string
          quantidade_esperada?: number | null
          quantidade_extraida?: number
          revisado?: boolean
          revisado_em?: string | null
          revisado_por?: string | null
          status?: string
          unidade_id?: number
        }
        Update: {
          arquivo_nome?: string | null
          codigo?: string | null
          created_at?: string
          detalhes?: Json | null
          escala_id?: string | null
          id?: string
          quantidade_esperada?: number | null
          quantidade_extraida?: number
          revisado?: boolean
          revisado_em?: string | null
          revisado_por?: string | null
          status?: string
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "escalas_parse_log_escala_id_fkey"
            columns: ["escala_id"]
            isOneToOne: false
            referencedRelation: "escalas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalas_parse_log_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes: {
        Row: {
          canais_enviados: Json
          criado_em: string
          destinatario_role: string
          destinatario_user_id: string | null
          id: string
          lida: boolean
          lida_em: string | null
          mensagem: string | null
          relatorio_id: string | null
          tipo: string
          titulo: string
          unidade_id: number
        }
        Insert: {
          canais_enviados?: Json
          criado_em?: string
          destinatario_role?: string
          destinatario_user_id?: string | null
          id?: string
          lida?: boolean
          lida_em?: string | null
          mensagem?: string | null
          relatorio_id?: string | null
          tipo: string
          titulo: string
          unidade_id?: number
        }
        Update: {
          canais_enviados?: Json
          criado_em?: string
          destinatario_role?: string
          destinatario_user_id?: string | null
          id?: string
          lida?: boolean
          lida_em?: string | null
          mensagem?: string | null
          relatorio_id?: string | null
          tipo?: string
          titulo?: string
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: false
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          criado_em: string
          id: string
          nome: string
          perfil: Database["public"]["Enums"]["app_role"]
          posto_graduacao: string
          re: string
          unidade: string
          unidade_id: number
        }
        Insert: {
          criado_em?: string
          id: string
          nome?: string
          perfil?: Database["public"]["Enums"]["app_role"]
          posto_graduacao?: string
          re?: string
          unidade?: string
          unidade_id?: number
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
          perfil?: Database["public"]["Enums"]["app_role"]
          posto_graduacao?: string
          re?: string
          unidade?: string
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "profiles_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorio_composicao: {
        Row: {
          assinatura_path: string | null
          criado_em: string
          encarregado_re: string | null
          relatorio_base_path: string
          relatorio_id: string
          unidade_id: number
        }
        Insert: {
          assinatura_path?: string | null
          criado_em?: string
          encarregado_re?: string | null
          relatorio_base_path: string
          relatorio_id: string
          unidade_id: number
        }
        Update: {
          assinatura_path?: string | null
          criado_em?: string
          encarregado_re?: string | null
          relatorio_base_path?: string
          relatorio_id?: string
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_composicao_relatorio_id_fkey"
            columns: ["relatorio_id"]
            isOneToOne: true
            referencedRelation: "relatorios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relatorio_composicao_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorio_rascunhos: {
        Row: {
          atualizado_em: string
          criado_em: string
          device_id: string | null
          etapa: number
          historico_posses: Json
          iniciado_em: string | null
          nome_responsavel: string | null
          numero_escala: string
          payload: Json
          re_responsavel: string | null
          sicoordop_indisponivel: boolean
          unidade_id: number
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          device_id?: string | null
          etapa?: number
          historico_posses?: Json
          iniciado_em?: string | null
          nome_responsavel?: string | null
          numero_escala: string
          payload: Json
          re_responsavel?: string | null
          sicoordop_indisponivel?: boolean
          unidade_id?: number
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          device_id?: string | null
          etapa?: number
          historico_posses?: Json
          iniciado_em?: string | null
          nome_responsavel?: string | null
          numero_escala?: string
          payload?: Json
          re_responsavel?: string | null
          sicoordop_indisponivel?: boolean
          unidade_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "relatorio_rascunhos_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      relatorios: {
        Row: {
          arquivo_nome: string | null
          baixado_em: string | null
          chefe_escala_nome: string | null
          chefe_escala_posto: string | null
          codigo_relatorio: string
          coordenador_nome: string | null
          coordenador_posto: string | null
          criado_em: string
          data_servico: string | null
          data_suspeita: boolean
          dejem_subtipo: string | null
          device_id: string | null
          enviado_em: string
          escala_incluida: boolean | null
          escala_upload_path: string | null
          historico: string | null
          historico_posses: Json
          hora_inicio: string | null
          hora_termino: string | null
          id: string
          livro_id: string | null
          mapa_forca: string | null
          nome_responsavel: string | null
          numero_escala: string | null
          observacoes: string | null
          oficiais: number | null
          opm: string | null
          pdf_atual_path: string | null
          pdf_regerado_em: string | null
          pdf_regerado_por: string | null
          pdf_sha256: string | null
          pdf_versao: number
          pracas: number | null
          processo_sei: string | null
          protocolo: string
          protocolo_resultado: string | null
          re_responsavel: string | null
          sicoordop_indisponivel: boolean
          tipo_servico: string | null
          total_efetivo: number | null
          trocou_de_dispositivo: boolean
          unidade_id: number
          usuario_id: string | null
          viaturas_2_rodas: number | null
          viaturas_4_rodas: number | null
        }
        Insert: {
          arquivo_nome?: string | null
          baixado_em?: string | null
          chefe_escala_nome?: string | null
          chefe_escala_posto?: string | null
          codigo_relatorio: string
          coordenador_nome?: string | null
          coordenador_posto?: string | null
          criado_em?: string
          data_servico?: string | null
          data_suspeita?: boolean
          dejem_subtipo?: string | null
          device_id?: string | null
          enviado_em?: string
          escala_incluida?: boolean | null
          escala_upload_path?: string | null
          historico?: string | null
          historico_posses?: Json
          hora_inicio?: string | null
          hora_termino?: string | null
          id?: string
          livro_id?: string | null
          mapa_forca?: string | null
          nome_responsavel?: string | null
          numero_escala?: string | null
          observacoes?: string | null
          oficiais?: number | null
          opm?: string | null
          pdf_atual_path?: string | null
          pdf_regerado_em?: string | null
          pdf_regerado_por?: string | null
          pdf_sha256?: string | null
          pdf_versao?: number
          pracas?: number | null
          processo_sei?: string | null
          protocolo?: string
          protocolo_resultado?: string | null
          re_responsavel?: string | null
          sicoordop_indisponivel?: boolean
          tipo_servico?: string | null
          total_efetivo?: number | null
          trocou_de_dispositivo?: boolean
          unidade_id?: number
          usuario_id?: string | null
          viaturas_2_rodas?: number | null
          viaturas_4_rodas?: number | null
        }
        Update: {
          arquivo_nome?: string | null
          baixado_em?: string | null
          chefe_escala_nome?: string | null
          chefe_escala_posto?: string | null
          codigo_relatorio?: string
          coordenador_nome?: string | null
          coordenador_posto?: string | null
          criado_em?: string
          data_servico?: string | null
          data_suspeita?: boolean
          dejem_subtipo?: string | null
          device_id?: string | null
          enviado_em?: string
          escala_incluida?: boolean | null
          escala_upload_path?: string | null
          historico?: string | null
          historico_posses?: Json
          hora_inicio?: string | null
          hora_termino?: string | null
          id?: string
          livro_id?: string | null
          mapa_forca?: string | null
          nome_responsavel?: string | null
          numero_escala?: string | null
          observacoes?: string | null
          oficiais?: number | null
          opm?: string | null
          pdf_atual_path?: string | null
          pdf_regerado_em?: string | null
          pdf_regerado_por?: string | null
          pdf_sha256?: string | null
          pdf_versao?: number
          pracas?: number | null
          processo_sei?: string | null
          protocolo?: string
          protocolo_resultado?: string | null
          re_responsavel?: string | null
          sicoordop_indisponivel?: boolean
          tipo_servico?: string | null
          total_efetivo?: number | null
          trocou_de_dispositivo?: boolean
          unidade_id?: number
          usuario_id?: string | null
          viaturas_2_rodas?: number | null
          viaturas_4_rodas?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "relatorios_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "configuracao_unidade"
            referencedColumns: ["id"]
          },
        ]
      }
      sistema_logs: {
        Row: {
          categoria: string
          contexto: Json | null
          criado_em: string
          duracao_ms: number | null
          id: string
          ip: string | null
          mensagem: string
          nivel: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          categoria: string
          contexto?: Json | null
          criado_em?: string
          duracao_ms?: number | null
          id?: string
          ip?: string | null
          mensagem: string
          nivel?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          categoria?: string
          contexto?: Json | null
          criado_em?: string
          duracao_ms?: number | null
          id?: string
          ip?: string | null
          mensagem?: string
          nivel?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      super_admins: {
        Row: {
          criado_em: string
          user_id: string
        }
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_arquivo_da_unidade: {
        Args: { _bucket: string; _path: string }
        Returns: boolean
      }
      admin_contagem_relatorios_por_usuario: {
        Args: never
        Returns: {
          total: number
          usuario_id: string
        }[]
      }
      admin_da_unidade: { Args: { _unidade_id: number }; Returns: boolean }
      admin_estatisticas_detalhe_opm: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dejem: number
          delegada: number
          efetivo: number
          oficiais: number
          opm: string
          pracas: number
          total: number
          viaturas2: number
          viaturas4: number
        }[]
      }
      admin_estatisticas_heatmap: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dow: number
          faixa: number
          total: number
        }[]
      }
      admin_estatisticas_integridade: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          atraso_medio_horas: number
          data_suspeita: number
          regerados: number
          trocou_dispositivo: number
        }[]
      }
      admin_estatisticas_por_dia: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dejem: number
          delegada: number
          dia: string
          total: number
        }[]
      }
      admin_estatisticas_por_dow: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dow: number
          total: number
        }[]
      }
      admin_estatisticas_por_mes: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dejem: number
          delegada: number
          mes: string
          total: number
        }[]
      }
      admin_estatisticas_por_opm: {
        Args: {
          _ano?: string
          _limit?: number
          _mes?: string
          _opm?: string
          _tipo?: string
        }
        Returns: {
          opm: string
          total: number
        }[]
      }
      admin_estatisticas_por_subtipo: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          subtipo: string
          total: number
        }[]
      }
      admin_estatisticas_top_usuarios: {
        Args: {
          _ano?: string
          _limit?: number
          _mes?: string
          _opm?: string
          _tipo?: string
        }
        Returns: {
          nome: string
          re: string
          total: number
          usuario_id: string
        }[]
      }
      admin_estatisticas_totais: {
        Args: { _ano?: string; _mes?: string; _opm?: string; _tipo?: string }
        Returns: {
          dejem: number
          delegada: number
          efetivo: number
          oficiais: number
          pracas: number
          total: number
          viaturas2: number
          viaturas4: number
        }[]
      }
      admin_limpar_logs_antigos: {
        Args: { _dias?: number }
        Returns: {
          removidos: number
          tabela: string
        }[]
      }
      gerar_codigo_relatorio: { Args: { _tipo: string }; Returns: string }
      gerar_protocolo: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      pode_unidade: { Args: { _unidade_id: number }; Returns: boolean }
      publicar_composicao_relatorio: {
        Args: {
          _admin: string
          _escala_path: string
          _hash: string
          _id: string
          _nome: string
          _path: string
          _versao: number
        }
        Returns: boolean
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      unidade_do_usuario: { Args: { _user_id: string }; Returns: number }
    }
    Enums: {
      app_role: "usuario" | "administrador"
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
      app_role: ["usuario", "administrador"],
    },
  },
} as const
