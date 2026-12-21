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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      api_global_usage: {
        Row: {
          count: number
          day: string
          fn: string
        }
        Insert: {
          count?: number
          day?: string
          fn: string
        }
        Update: {
          count?: number
          day?: string
          fn?: string
        }
        Relationships: []
      }
      api_guest_usage: {
        Row: {
          count: number
          day: string
          fn: string
          key: string
        }
        Insert: {
          count?: number
          day?: string
          fn: string
          key: string
        }
        Update: {
          count?: number
          day?: string
          fn?: string
          key?: string
        }
        Relationships: []
      }
      api_usage: {
        Row: {
          count: number
          day: string
          fn: string
          user_id: string
        }
        Insert: {
          count?: number
          day?: string
          fn: string
          user_id: string
        }
        Update: {
          count?: number
          day?: string
          fn?: string
          user_id?: string
        }
        Relationships: []
      }
      biker_badges: {
        Row: {
          category: string
          color: string
          created_at: string
          description: string | null
          icon: string
          id: string
          name: string
          requirement_type: string
          requirement_value: number | null
          slug: string
        }
        Insert: {
          category?: string
          color?: string
          created_at?: string
          description?: string | null
          icon?: string
          id?: string
          name: string
          requirement_type?: string
          requirement_value?: number | null
          slug: string
        }
        Update: {
          category?: string
          color?: string
          created_at?: string
          description?: string | null
          icon?: string
          id?: string
          name?: string
          requirement_type?: string
          requirement_value?: number | null
          slug?: string
        }
        Relationships: []
      }
      border_checkpoints: {
        Row: {
          avg_wait_minutes: number | null
          created_at: string
          documents_required: string[] | null
          from_state: string
          id: string
          is_active: boolean | null
          lat: number
          lng: number
          name: string
          tips: string | null
          to_state: string
        }
        Insert: {
          avg_wait_minutes?: number | null
          created_at?: string
          documents_required?: string[] | null
          from_state: string
          id?: string
          is_active?: boolean | null
          lat: number
          lng: number
          name: string
          tips?: string | null
          to_state: string
        }
        Update: {
          avg_wait_minutes?: number | null
          created_at?: string
          documents_required?: string[] | null
          from_state?: string
          id?: string
          is_active?: boolean | null
          lat?: number
          lng?: number
          name?: string
          tips?: string | null
          to_state?: string
        }
        Relationships: []
      }
      cafe_details: {
        Row: {
          bike_parking: string | null
          closed_day: string | null
          closes_at: string | null
          confirmed_by: string
          destination_id: string
          last_confirmed_at: string | null
          opens_at: string | null
          road_note: string | null
          status: string
          updated_at: string
        }
        Insert: {
          bike_parking?: string | null
          closed_day?: string | null
          closes_at?: string | null
          confirmed_by?: string
          destination_id: string
          last_confirmed_at?: string | null
          opens_at?: string | null
          road_note?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          bike_parking?: string | null
          closed_day?: string | null
          closes_at?: string | null
          confirmed_by?: string
          destination_id?: string
          last_confirmed_at?: string | null
          opens_at?: string | null
          road_note?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_details_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: true
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_reports: {
        Row: {
          answer: string
          changes: string[]
          created_at: string
          destination_id: string
          id: string
          user_id: string
        }
        Insert: {
          answer: string
          changes?: string[]
          created_at?: string
          destination_id: string
          id?: string
          user_id?: string
        }
        Update: {
          answer?: string
          changes?: string[]
          created_at?: string
          destination_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_reports_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
        ]
      }
      convoy_links: {
        Row: {
          event_id: string
          updated_at: string
          whatsapp_url: string
        }
        Insert: {
          event_id: string
          updated_at?: string
          whatsapp_url: string
        }
        Update: {
          event_id?: string
          updated_at?: string
          whatsapp_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "convoy_links_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reports: {
        Row: {
          action: string | null
          created_at: string
          details: string | null
          excerpt: string | null
          id: string
          media_url: string | null
          reason: string
          reporter_id: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_link: string | null
          target_type: string
          target_user_id: string | null
        }
        Insert: {
          details?: string | null
          reason: string
          target_id: string
          target_type: string
        }
        Update: {
          [_ in never]: never
        }
        Relationships: []
      }
      communities: {
        Row: {
          about: string | null
          admin_name: string | null
          category: string
          city: string | null
          community_type: string
          cover_image_url: string | null
          created_at: string
          creator_id: string
          description: string | null
          formation_year: number | null
          id: string
          is_private: boolean
          member_count: number
          name: string
          pinned_post_id: string | null
          rules: string | null
          updated_at: string
        }
        Insert: {
          about?: string | null
          admin_name?: string | null
          category?: string
          city?: string | null
          community_type?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          formation_year?: number | null
          id?: string
          is_private?: boolean
          member_count?: number
          name: string
          pinned_post_id?: string | null
          rules?: string | null
          updated_at?: string
        }
        Update: {
          about?: string | null
          admin_name?: string | null
          category?: string
          city?: string | null
          community_type?: string
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          formation_year?: number | null
          id?: string
          is_private?: boolean
          member_count?: number
          name?: string
          pinned_post_id?: string | null
          rules?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      community_events: {
        Row: {
          community_id: string | null
          cover_image_url: string | null
          created_at: string
          creator_id: string
          description: string | null
          end_date: string | null
          event_date: string
          event_type: string
          destination_id: string | null
          festival_id: string | null
          id: string
          location: string | null
          max_attendees: number | null
          meeting_lat: number | null
          meeting_lng: number | null
          night_stop: string | null
          pace: string | null
          pillion_seats: number | null
          route: Json | null
          route_trip_id: string | null
          title: string
          updated_at: string
          vehicles: string[]
        }
        Insert: {
          community_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          end_date?: string | null
          event_date: string
          event_type?: string
          destination_id?: string | null
          festival_id?: string | null
          id?: string
          location?: string | null
          max_attendees?: number | null
          meeting_lat?: number | null
          meeting_lng?: number | null
          night_stop?: string | null
          pace?: string | null
          pillion_seats?: number | null
          route?: Json | null
          route_trip_id?: string | null
          title: string
          updated_at?: string
          vehicles?: string[]
        }
        Update: {
          community_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          end_date?: string | null
          event_date?: string
          event_type?: string
          destination_id?: string | null
          festival_id?: string | null
          id?: string
          location?: string | null
          max_attendees?: number | null
          meeting_lat?: number | null
          meeting_lng?: number | null
          night_stop?: string | null
          pace?: string | null
          pillion_seats?: number | null
          route?: Json | null
          route_trip_id?: string | null
          title?: string
          updated_at?: string
          vehicles?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "community_events_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_events_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "community_events_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_events_festival_id_fkey"
            columns: ["festival_id"]
            isOneToOne: false
            referencedRelation: "northeast_events"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string
          role: string
          status: string
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      community_posts: {
        Row: {
          community_id: string | null
          content: string
          created_at: string
          event_id: string | null
          id: string
          location: string | null
          post_type: string
          road_flags: string[]
          road_place: string | null
          road_status: string | null
          share_count: number
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          community_id?: string | null
          content: string
          created_at?: string
          event_id?: string | null
          id?: string
          location?: string | null
          post_type?: string
          road_flags?: string[]
          road_place?: string | null
          road_status?: string | null
          share_count?: number
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          community_id?: string | null
          content?: string
          created_at?: string
          event_id?: string | null
          id?: string
          location?: string | null
          post_type?: string
          road_flags?: string[]
          road_place?: string | null
          road_status?: string | null
          share_count?: number
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string | null
          participant_1: string
          participant_2: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_1: string
          participant_2: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string | null
          participant_1?: string
          participant_2?: string
        }
        Relationships: []
      }
      destinations: {
        Row: {
          added_by: string | null
          best_time: string | null
          biker_friendly: boolean | null
          category: string
          confirmations: number
          coordinates: unknown
          created_at: string
          description: string | null
          discovery_status: string
          duration: string | null
          entry_fee: string | null
          highlights: string[] | null
          id: string
          image_credits: Json
          images: string[] | null
          is_featured: boolean | null
          location: string
          name: string
          rating: number | null
          review_count: number | null
          slug: string
          state: string | null
          updated_at: string
          verification: string
          verified_at: string | null
        }
        Insert: {
          added_by?: string | null
          best_time?: string | null
          biker_friendly?: boolean | null
          category: string
          confirmations?: number
          coordinates?: unknown
          created_at?: string
          description?: string | null
          discovery_status?: string
          duration?: string | null
          entry_fee?: string | null
          highlights?: string[] | null
          id?: string
          image_credits?: Json
          images?: string[] | null
          is_featured?: boolean | null
          location: string
          name: string
          rating?: number | null
          review_count?: number | null
          slug?: string
          state?: string | null
          updated_at?: string
          verification?: string
          verified_at?: string | null
        }
        Update: {
          added_by?: string | null
          best_time?: string | null
          biker_friendly?: boolean | null
          category?: string
          confirmations?: number
          coordinates?: unknown
          created_at?: string
          description?: string | null
          discovery_status?: string
          duration?: string | null
          entry_fee?: string | null
          highlights?: string[] | null
          id?: string
          image_credits?: Json
          images?: string[] | null
          is_featured?: boolean | null
          location?: string
          name?: string
          rating?: number | null
          review_count?: number | null
          slug?: string
          state?: string | null
          updated_at?: string
          verification?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destinations_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          is_read: boolean
          sender_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      enquiries: {
        Row: {
          channel: string | null
          created_at: string
          destination: string | null
          drive_mode: string | null
          end_date: string | null
          guests: number | null
          id: string
          listing_id: string | null
          listing_name: string
          message: string | null
          reference: string
          start_date: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          channel?: string | null
          created_at?: string
          destination?: string | null
          drive_mode?: string | null
          end_date?: string | null
          guests?: number | null
          id?: string
          listing_id?: string | null
          listing_name: string
          message?: string | null
          reference?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          channel?: string | null
          created_at?: string
          destination?: string | null
          drive_mode?: string | null
          end_date?: string | null
          guests?: number | null
          id?: string
          listing_id?: string | null
          listing_name?: string
          message?: string | null
          reference?: string
          start_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "stays"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      feedback: {
        Row: {
          app_release: string | null
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          kind: string
          message: string
          page: string | null
          platform: string | null
          screen_width: number | null
          status: string
          user_id: string
        }
        Insert: {
          app_release?: string | null
          kind: string
          message: string
          page?: string | null
          platform?: string | null
          screen_width?: number | null
        }
        Update: {
          status?: string
        }
        Relationships: []
      }
      friend_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          receiver_id: string
          sender_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          receiver_id: string
          sender_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          receiver_id?: string
          sender_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      group_trip_participants: {
        Row: {
          id: string
          joined_at: string
          trip_id: string
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          trip_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_trip_participants_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "group_trips"
            referencedColumns: ["id"]
          },
        ]
      }
      group_trips: {
        Row: {
          cost: string | null
          created_at: string
          description: string | null
          difficulty: string | null
          duration: string | null
          highlights: string[] | null
          id: string
          image_url: string | null
          is_featured: boolean | null
          max_participants: number | null
          organizer_id: string
          start_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          cost?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          duration?: string | null
          highlights?: string[] | null
          id?: string
          image_url?: string | null
          is_featured?: boolean | null
          max_participants?: number | null
          organizer_id: string
          start_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          cost?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string | null
          duration?: string | null
          highlights?: string[] | null
          id?: string
          image_url?: string | null
          is_featured?: boolean | null
          max_participants?: number | null
          organizer_id?: string
          start_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      guide_likes: {
        Row: {
          created_at: string
          guide_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          guide_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          guide_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guide_likes_guide_id_fkey"
            columns: ["guide_id"]
            isOneToOne: false
            referencedRelation: "guides"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          author_badge: string | null
          author_id: string
          category: string
          content: string
          cover_image: string | null
          created_at: string
          destination_preload: string | null
          difficulty: string | null
          event_id: string | null
          excerpt: string | null
          id: string
          is_featured: boolean | null
          is_published: boolean | null
          likes_count: number | null
          rating: number | null
          read_time_min: number | null
          route_data: Json | null
          slug: string
          source_diary_id: string | null
          state: string | null
          tags: string[] | null
          title: string
          updated_at: string
          views_count: number | null
        }
        Insert: {
          author_badge?: string | null
          author_id: string
          category?: string
          content?: string
          cover_image?: string | null
          created_at?: string
          destination_preload?: string | null
          difficulty?: string | null
          event_id?: string | null
          excerpt?: string | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          likes_count?: number | null
          rating?: number | null
          read_time_min?: number | null
          route_data?: Json | null
          slug: string
          source_diary_id?: string | null
          state?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          views_count?: number | null
        }
        Update: {
          author_badge?: string | null
          author_id?: string
          category?: string
          content?: string
          cover_image?: string | null
          created_at?: string
          destination_preload?: string | null
          difficulty?: string | null
          event_id?: string | null
          excerpt?: string | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          likes_count?: number | null
          rating?: number | null
          read_time_min?: number | null
          route_data?: Json | null
          slug?: string
          source_diary_id?: string | null
          state?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          views_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "guides_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guides_source_diary_id_fkey"
            columns: ["source_diary_id"]
            isOneToOne: false
            referencedRelation: "trip_diary_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      help_point_confirmations: {
        Row: {
          created_at: string
          help_point_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          help_point_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          help_point_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_point_confirmations_help_point_id_fkey"
            columns: ["help_point_id"]
            isOneToOne: false
            referencedRelation: "help_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "help_point_confirmations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      help_point_phones: {
        Row: {
          created_at: string
          help_point_id: string
          phone: string
          reviewed_at: string | null
          status: string
          submitted_by: string | null
        }
        Insert: {
          created_at?: string
          help_point_id: string
          phone: string
          reviewed_at?: string | null
          status?: string
          submitted_by?: string | null
        }
        Update: {
          created_at?: string
          help_point_id?: string
          phone?: string
          reviewed_at?: string | null
          status?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "help_point_phones_help_point_id_fkey"
            columns: ["help_point_id"]
            isOneToOne: false
            referencedRelation: "help_points"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "help_point_phones_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      help_points: {
        Row: {
          added_by: string | null
          area: string | null
          confirmations: number
          created_at: string
          id: string
          kind: string
          lat: number
          lng: number
          name: string
          notes: string | null
          open_24h: boolean
          serves: string | null
          state: string
          updated_at: string
          verification: string
          verified_at: string | null
        }
        Insert: {
          added_by?: string | null
          area?: string | null
          confirmations?: number
          created_at?: string
          id?: string
          kind: string
          lat: number
          lng: number
          name: string
          notes?: string | null
          open_24h?: boolean
          serves?: string | null
          state: string
          updated_at?: string
          verification?: string
          verified_at?: string | null
        }
        Update: {
          added_by?: string | null
          area?: string | null
          confirmations?: number
          created_at?: string
          id?: string
          kind?: string
          lat?: number
          lng?: number
          name?: string
          notes?: string | null
          open_24h?: boolean
          serves?: string | null
          state?: string
          updated_at?: string
          verification?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "help_points_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      kb_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          document_id: string
          embedding: string
          id: string
          model_version: string
        }
        Insert: {
          chunk_index?: number
          content: string
          created_at?: string
          document_id: string
          embedding: string
          id?: string
          model_version?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          document_id?: string
          embedding?: string
          id?: string
          model_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "kb_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_documents: {
        Row: {
          content: string
          content_hash: string
          created_at: string
          id: string
          metadata: Json
          source_id: string | null
          source_kind: string
          title: string
          updated_at: string
          url: string | null
        }
        Insert: {
          content: string
          content_hash: string
          created_at?: string
          id?: string
          metadata?: Json
          source_id?: string | null
          source_kind: string
          title: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          content?: string
          content_hash?: string
          created_at?: string
          id?: string
          metadata?: Json
          source_id?: string | null
          source_kind?: string
          title?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      host_verification_requests: {
        Row: {
          checks: string[]
          created_at: string
          id: string
          listing_id: string
          note: string | null
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          checks?: string[]
          created_at?: string
          id?: string
          listing_id: string
          note?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          checks?: string[]
          created_at?: string
          id?: string
          listing_id?: string
          note?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "host_verification_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "stays"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_claims: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          note: string | null
          phone: string
          relation: string
          reviewed_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          note?: string | null
          phone: string
          relation: string
          reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          note?: string | null
          phone?: string
          relation?: string
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_claims_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "stays"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_reviews: {
        Row: {
          body: string | null
          created_at: string
          host_replied_at: string | null
          host_reply: string | null
          id: string
          listing_id: string
          rating: number
          stay_confirmed: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          host_replied_at?: string | null
          host_reply?: string | null
          id?: string
          listing_id: string
          rating: number
          stay_confirmed?: boolean
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          host_replied_at?: string | null
          host_reply?: string | null
          id?: string
          listing_id?: string
          rating?: number
          stay_confirmed?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "stays"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      listing_views: {
        Row: {
          day: string
          listing_id: string
          views: number
        }
        Insert: {
          day?: string
          listing_id: string
          views?: number
        }
        Update: {
          day?: string
          listing_id?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "listing_views_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "stays"
            referencedColumns: ["id"]
          },
        ]
      }
      live_rides: {
        Row: {
          destination: Json | null
          ended_at: string | null
          event_id: string | null
          expected_at: string | null
          id: string
          join_code: string
          last_activity_at: string
          owner_id: string
          previous_route: Json | null
          regroup_stops: number[]
          route: Json
          route_changed_at: string | null
          route_version: number
          started_at: string
          status: string
          stops: Json
          sweep_user_id: string | null
          title: string
          trip_id: string | null
        }
        Insert: {
          destination?: Json | null
          ended_at?: string | null
          event_id?: string | null
          expected_at?: string | null
          id?: string
          join_code: string
          last_activity_at?: string
          owner_id: string
          previous_route?: Json | null
          regroup_stops?: number[]
          route?: Json
          route_changed_at?: string | null
          route_version?: number
          started_at?: string
          status?: string
          stops?: Json
          sweep_user_id?: string | null
          title: string
          trip_id?: string | null
        }
        Update: {
          destination?: Json | null
          ended_at?: string | null
          event_id?: string | null
          expected_at?: string | null
          id?: string
          join_code?: string
          last_activity_at?: string
          owner_id?: string
          previous_route?: Json | null
          regroup_stops?: number[]
          route?: Json
          route_changed_at?: string | null
          route_version?: number
          started_at?: string
          status?: string
          stops?: Json
          sweep_user_id?: string | null
          title?: string
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_rides_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "community_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_rides_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_rides_sweep_user_id_fkey"
            columns: ["sweep_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "live_rides_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      live_ride_members: {
        Row: {
          joined_at: string
          ride_id: string
          user_id: string
        }
        Insert: {
          joined_at?: string
          ride_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          ride_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_ride_members_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "live_rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_ride_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_arrivals: {
        Row: {
          arrived_at: string
          id: string
          place: string | null
          ride_id: string
          user_id: string
        }
        Insert: {
          arrived_at?: string
          id?: string
          place?: string | null
          ride_id: string
          user_id: string
        }
        Update: {
          arrived_at?: string
          id?: string
          place?: string | null
          ride_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_arrivals_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "live_rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_arrivals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_checkins: {
        Row: {
          created_at: string
          id: string
          lat: number | null
          lng: number | null
          ride_id: string
          text: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          ride_id: string
          text: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number | null
          lng?: number | null
          ride_id?: string
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_checkins_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "live_rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_positions: {
        Row: {
          accuracy_m: number | null
          battery_pct: number | null
          charging: boolean | null
          lat: number
          lng: number
          moved_at: string
          moved_lat: number
          moved_lng: number
          recorded_at: string
          ride_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          accuracy_m?: number | null
          battery_pct?: number | null
          charging?: boolean | null
          lat: number
          lng: number
          moved_at: string
          moved_lat: number
          moved_lng: number
          recorded_at: string
          ride_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy_m?: number | null
          battery_pct?: number | null
          charging?: boolean | null
          lat?: number
          lng?: number
          moved_at?: string
          moved_lat?: number
          moved_lng?: number
          recorded_at?: string
          ride_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_positions_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "live_rides"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_positions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_watch_links: {
        Row: {
          created_at: string
          id: string
          label: string
          revoked_at: string | null
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          label: string
          revoked_at?: string | null
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          revoked_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_watch_links_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      moderation_holds: {
        Row: {
          held_at: string
          target_id: string
          target_type: string
        }
        Insert: {
          [_ in never]: never
        }
        Update: {
          [_ in never]: never
        }
        Relationships: []
      }
      network_reports: {
        Row: {
          carrier: string
          created_at: string
          id: string
          lat: number
          lng: number
          observed_at: string
          signal: string
          user_id: string
        }
        Insert: {
          carrier: string
          created_at?: string
          id?: string
          lat: number
          lng: number
          observed_at?: string
          signal: string
          user_id?: string
        }
        Update: {
          carrier?: string
          created_at?: string
          id?: string
          lat?: number
          lng?: number
          observed_at?: string
          signal?: string
          user_id?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          email: string
          id: string
          is_active: boolean
          subscribed_at: string
        }
        Insert: {
          email: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
        }
        Update: {
          email?: string
          id?: string
          is_active?: boolean
          subscribed_at?: string
        }
        Relationships: []
      }
      festival_reminders: {
        Row: {
          created_at: string
          event_id: string
          sent_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      northeast_events: {
        Row: {
          community: string | null
          created_at: string
          date_status: string
          edition_year: number
          end_date: string
          id: string
          crafts: Json
          gallery: Json
          image_credit: Json | null
          image_url: string | null
          is_published: boolean
          kind: string
          latitude: number | null
          longitude: number | null
          match_radius_km: number
          name: string
          plan_destination: string
          slug: string
          source_url: string | null
          start_date: string
          state: string
          summary: string
          ticket_url: string | null
          travel_notes: string | null
          updated_at: string
          venue: string
        }
        Insert: {
          community?: string | null
          created_at?: string
          date_status: string
          edition_year: number
          end_date: string
          id?: string
          crafts?: Json
          gallery?: Json
          image_credit?: Json | null
          image_url?: string | null
          is_published?: boolean
          kind?: string
          latitude?: number | null
          longitude?: number | null
          match_radius_km?: number
          name: string
          plan_destination: string
          slug: string
          source_url?: string | null
          start_date: string
          state: string
          summary: string
          ticket_url?: string | null
          travel_notes?: string | null
          updated_at?: string
          venue: string
        }
        Update: {
          community?: string | null
          created_at?: string
          date_status?: string
          edition_year?: number
          end_date?: string
          id?: string
          crafts?: Json
          gallery?: Json
          image_credit?: Json | null
          image_url?: string | null
          is_published?: boolean
          kind?: string
          latitude?: number | null
          longitude?: number | null
          match_radius_km?: number
          name?: string
          plan_destination?: string
          slug?: string
          source_url?: string | null
          start_date?: string
          state?: string
          summary?: string
          ticket_url?: string | null
          travel_notes?: string | null
          updated_at?: string
          venue?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          post_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          post_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          post_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      permit_documents: {
        Row: {
          created_at: string
          document_type: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          document_type: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_type?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      permit_status: {
        Row: {
          applied_date: string | null
          created_at: string
          expiry_date: string | null
          id: string
          notes: string | null
          received_date: string | null
          state: string
          status: string
          trip_date: string | null
          trip_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          applied_date?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          notes?: string | null
          received_date?: string | null
          state: string
          status?: string
          trip_date?: string | null
          trip_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          applied_date?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          notes?: string | null
          received_date?: string | null
          state?: string
          status?: string
          trip_date?: string | null
          trip_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pit_stop_votes: {
        Row: {
          created_at: string
          id: string
          pit_stop_id: string
          user_id: string
          vote_type: string
        }
        Insert: {
          created_at?: string
          id?: string
          pit_stop_id: string
          user_id: string
          vote_type: string
        }
        Update: {
          created_at?: string
          id?: string
          pit_stop_id?: string
          user_id?: string
          vote_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "pit_stop_votes_pit_stop_id_fkey"
            columns: ["pit_stop_id"]
            isOneToOne: false
            referencedRelation: "pit_stops"
            referencedColumns: ["id"]
          },
        ]
      }
      pit_stops: {
        Row: {
          category: string
          created_at: string
          crowd_status: string | null
          crowd_updated_at: string | null
          description: string | null
          id: string
          is_verified: boolean | null
          lat: number
          lng: number
          must_try: string | null
          name: string
          route_name: string | null
          state: string | null
          upvotes: number | null
          user_id: string
        }
        Insert: {
          category?: string
          created_at?: string
          crowd_status?: string | null
          crowd_updated_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          lat: number
          lng: number
          must_try?: string | null
          name: string
          route_name?: string | null
          state?: string | null
          upvotes?: number | null
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          crowd_status?: string | null
          crowd_updated_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          lat?: number
          lng?: number
          must_try?: string | null
          name?: string
          route_name?: string | null
          state?: string | null
          upvotes?: number | null
          user_id?: string
        }
        Relationships: []
      }
      place_confirmations: {
        Row: {
          created_at: string
          destination_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          destination_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          destination_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "place_confirmations_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_confirmations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      place_reviews: {
        Row: {
          body: string | null
          created_at: string
          destination_id: string
          id: string
          rating: number
          updated_at: string
          user_id: string
          visited_on: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string
          destination_id: string
          id?: string
          rating: number
          updated_at?: string
          user_id?: string
          visited_on?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          destination_id?: string
          id?: string
          rating?: number
          updated_at?: string
          user_id?: string
          visited_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "place_reviews_destination_id_fkey"
            columns: ["destination_id"]
            isOneToOne: false
            referencedRelation: "destinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      post_bookmarks: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_images: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          post_id: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          post_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_images_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_poll_options: {
        Row: {
          display_order: number
          id: string
          label: string
          poll_id: string
        }
        Insert: {
          display_order?: number
          id?: string
          label: string
          poll_id: string
        }
        Update: {
          display_order?: number
          id?: string
          label?: string
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      post_poll_votes: {
        Row: {
          created_at: string
          id: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "post_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      post_polls: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          post_id: string
          question: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          post_id: string
          question: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          post_id?: string
          question?: string
        }
        Relationships: []
      }
      post_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      post_views: {
        Row: {
          id: string
          post_id: string
          user_id: string | null
          viewed_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id?: string | null
          viewed_at?: string
        }
        Update: {
          id?: string
          post_id?: string
          user_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          completed_trips_count: number
          created_at: string
          eco_points: number | null
          full_name: string | null
          hidden_gems_visited: number | null
          hide_from_search: boolean
          id: string
          interest_tags: string[] | null
          is_verified: boolean
          last_seen_at: string | null
          location: string | null
          preferences: Json | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          completed_trips_count?: number
          created_at?: string
          eco_points?: number | null
          full_name?: string | null
          hidden_gems_visited?: number | null
          hide_from_search?: boolean
          id?: string
          interest_tags?: string[] | null
          is_verified?: boolean
          last_seen_at?: string | null
          location?: string | null
          preferences?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          completed_trips_count?: number
          created_at?: string
          eco_points?: number | null
          full_name?: string | null
          hidden_gems_visited?: number | null
          hide_from_search?: boolean
          id?: string
          interest_tags?: string[] | null
          is_verified?: boolean
          last_seen_at?: string | null
          location?: string | null
          preferences?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          lat: number | null
          lng: number | null
          p256dh: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          lat?: number | null
          lng?: number | null
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          lat?: number | null
          lng?: number | null
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ride_participants: {
        Row: {
          id: string
          joined_at: string
          ride_id: string
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          ride_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          ride_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ride_participants_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "ride_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      ride_plans: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          difficulty: string
          id: string
          is_rain_ready: boolean | null
          max_riders: number
          ride_date: string
          route: string
          status: string
          title: string
          updated_at: string
          vehicle_tags: string[] | null
        }
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          difficulty?: string
          id?: string
          is_rain_ready?: boolean | null
          max_riders?: number
          ride_date: string
          route: string
          status?: string
          title: string
          updated_at?: string
          vehicle_tags?: string[] | null
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          difficulty?: string
          id?: string
          is_rain_ready?: boolean | null
          max_riders?: number
          ride_date?: string
          route?: string
          status?: string
          title?: string
          updated_at?: string
          vehicle_tags?: string[] | null
        }
        Relationships: []
      }
      road_report_votes: {
        Row: {
          created_at: string
          report_id: string
          updated_at: string
          user_id: string
          vote: string
        }
        Insert: {
          created_at?: string
          report_id: string
          updated_at?: string
          user_id?: string
          vote: string
        }
        Update: {
          created_at?: string
          report_id?: string
          updated_at?: string
          user_id?: string
          vote?: string
        }
        Relationships: [
          {
            foreignKeyName: "road_report_votes_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "road_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      road_reports: {
        Row: {
          created_at: string
          description: string | null
          expires_at: string | null
          id: string
          cleared_count: number
          is_active: boolean
          last_confirmed_at: string | null
          lat: number | null
          lng: number | null
          location: string
          report_type: string
          route_name: string
          severity: string
          still_there_count: number
          updated_at: string
          upvotes: number
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          cleared_count?: number
          is_active?: boolean
          last_confirmed_at?: string | null
          lat?: number | null
          lng?: number | null
          location: string
          report_type: string
          route_name: string
          severity?: string
          still_there_count?: number
          updated_at?: string
          upvotes?: number
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          cleared_count?: number
          is_active?: boolean
          last_confirmed_at?: string | null
          lat?: number | null
          lng?: number | null
          location?: string
          report_type?: string
          route_name?: string
          severity?: string
          still_there_count?: number
          updated_at?: string
          upvotes?: number
          user_id?: string
        }
        Relationships: []
      }
      road_scrape_cache: {
        Row: {
          data: Json | null
          fetched_at: string | null
          id: number
          refreshing_at: string | null
        }
        Insert: {
          data?: Json | null
          fetched_at?: string | null
          id?: number
          refreshing_at?: string | null
        }
        Update: {
          data?: Json | null
          fetched_at?: string | null
          id?: number
          refreshing_at?: string | null
        }
        Relationships: []
      }
      road_update_votes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
          vote: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id?: string
          vote: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
          vote?: string
        }
        Relationships: [
          {
            foreignKeyName: "road_update_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_items: {
        Row: {
          created_at: string
          id: string
          item_id: string
          kind: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      sos_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          sos_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          sos_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          sos_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sos_chat_messages_sos_id_fkey"
            columns: ["sos_id"]
            isOneToOne: false
            referencedRelation: "sos_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      sos_push_log: {
        Row: {
          sent_at: string
          sos_id: string
          user_id: string
        }
        Insert: {
          sent_at?: string
          sos_id: string
          user_id: string
        }
        Update: {
          sent_at?: string
          sos_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sos_push_log_sos_id_fkey"
            columns: ["sos_id"]
            isOneToOne: true
            referencedRelation: "sos_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      sos_requests: {
        Row: {
          accuracy_m: number | null
          created_at: string
          id: string
          is_active: boolean
          lat: number
          lng: number
          message: string | null
          resolved_at: string | null
          responder_id: string | null
          sos_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          accuracy_m?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          lat: number
          lng: number
          message?: string | null
          resolved_at?: string | null
          responder_id?: string | null
          sos_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accuracy_m?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          lat?: number
          lng?: number
          message?: string | null
          resolved_at?: string | null
          responder_id?: string | null
          sos_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stays: {
        Row: {
          admin_edited_at: string | null
          rating: number | null
          review_count: number
          host_checks: string[]
          host_verified_at: string | null
          owner_id: string | null
          pending_host_phone: string | null
          pending_host_whatsapp: string | null
          photos: string[]
          season_note: string | null
          address: string | null
          drive_mode: string | null
          hours: string | null
          listing_type: string
          vehicles: string[] | null
          website: string | null
          created_at: string
          description: string | null
          has_bike_parking: boolean | null
          has_fireplace: boolean | null
          has_hot_water: boolean | null
          host_community: string | null
          host_name: string | null
          host_phone: string | null
          host_whatsapp: string | null
          id: string
          image_url: string | null
          latitude: number | null
          longitude: number | null
          name: string
          network_reliability: string
          price_max: number | null
          price_min: number | null
          state: string
          status: string
          stay_type: string | null
          submitted_by: string | null
          updated_at: string
          village: string
        }
        Insert: {
          admin_edited_at?: string | null
          rating?: number | null
          review_count?: number
          host_checks?: string[]
          host_verified_at?: string | null
          owner_id?: string | null
          pending_host_phone?: string | null
          pending_host_whatsapp?: string | null
          photos?: string[]
          season_note?: string | null
          address?: string | null
          drive_mode?: string | null
          hours?: string | null
          listing_type?: string
          vehicles?: string[] | null
          website?: string | null
          created_at?: string
          description?: string | null
          has_bike_parking?: boolean | null
          has_fireplace?: boolean | null
          has_hot_water?: boolean | null
          host_community?: string | null
          host_name?: string | null
          host_phone?: string | null
          host_whatsapp?: string | null
          id?: string
          image_url?: string | null
          latitude?: number | null
          longitude?: number | null
          name: string
          network_reliability?: string
          price_max?: number | null
          price_min?: number | null
          state: string
          status?: string
          stay_type?: string | null
          submitted_by?: string | null
          updated_at?: string
          village: string
        }
        Update: {
          admin_edited_at?: string | null
          rating?: number | null
          review_count?: number
          host_checks?: string[]
          host_verified_at?: string | null
          owner_id?: string | null
          pending_host_phone?: string | null
          pending_host_whatsapp?: string | null
          photos?: string[]
          season_note?: string | null
          address?: string | null
          drive_mode?: string | null
          hours?: string | null
          listing_type?: string
          vehicles?: string[] | null
          website?: string | null
          created_at?: string
          description?: string | null
          has_bike_parking?: boolean | null
          has_fireplace?: boolean | null
          has_hot_water?: boolean | null
          host_community?: string | null
          host_name?: string | null
          host_phone?: string | null
          host_whatsapp?: string | null
          id?: string
          image_url?: string | null
          latitude?: number | null
          longitude?: number | null
          name?: string
          network_reliability?: string
          price_max?: number | null
          price_min?: number | null
          state?: string
          status?: string
          stay_type?: string | null
          submitted_by?: string | null
          updated_at?: string
          village?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          caption: string | null
          created_at: string
          expires_at: string
          id: string
          media_type: string
          media_url: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          media_type?: string
          media_url: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          media_type?: string
          media_url?: string
          user_id?: string
        }
        Relationships: []
      }
      story_views: {
        Row: {
          id: string
          story_id: string
          viewed_at: string
          viewer_id: string
        }
        Insert: {
          id?: string
          story_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          id?: string
          story_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      supply_reports: {
        Row: {
          created_at: string
          help_point_id: string | null
          id: string
          kind: string
          observed_at: string
          osm_ref: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          help_point_id?: string | null
          id?: string
          kind: string
          observed_at?: string
          osm_ref?: string | null
          status: string
          user_id?: string
        }
        Update: {
          created_at?: string
          help_point_id?: string | null
          id?: string
          kind?: string
          observed_at?: string
          osm_ref?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supply_reports_help_point_id_fkey"
            columns: ["help_point_id"]
            isOneToOne: false
            referencedRelation: "help_points"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          avatar_url: string | null
          created_at: string
          id: string
          is_approved: boolean | null
          location: string | null
          message: string
          name: string
          rating: number
          trip_name: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          is_approved?: boolean | null
          location?: string | null
          message: string
          name: string
          rating?: number
          trip_name?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          id?: string
          is_approved?: boolean | null
          location?: string | null
          message?: string
          name?: string
          rating?: number
          trip_name?: string | null
        }
        Relationships: []
      }
      travel_windows: {
        Row: {
          created_at: string
          end_date: string
          id: string
          note: string | null
          start_date: string
          states: string[]
          travel_mode: string
          updated_at: string
          user_id: string
        }
        Insert: {
          end_date: string
          note?: string | null
          start_date: string
          states: string[]
          travel_mode?: string
        }
        Update: {
          end_date?: string
          note?: string | null
          start_date?: string
          states?: string[]
          travel_mode?: string
        }
        Relationships: []
      }
      trip_diary_entries: {
        Row: {
          created_at: string
          day_number: number
          entry_date: string | null
          id: string
          is_published: boolean
          mood: string | null
          reflection: string | null
          trip_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_number?: number
          entry_date?: string | null
          id?: string
          is_published?: boolean
          mood?: string | null
          reflection?: string | null
          trip_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_number?: number
          entry_date?: string | null
          id?: string
          is_published?: boolean
          mood?: string | null
          reflection?: string | null
          trip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_diary_entries_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_diary_photos: {
        Row: {
          caption: string | null
          created_at: string
          diary_entry_id: string
          display_order: number
          id: string
          image_url: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          diary_entry_id: string
          display_order?: number
          id?: string
          image_url: string
          user_id: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          diary_entry_id?: string
          display_order?: number
          id?: string
          image_url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_diary_photos_diary_entry_id_fkey"
            columns: ["diary_entry_id"]
            isOneToOne: false
            referencedRelation: "trip_diary_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_invite_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          sender_id: string
          trip_invite_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          sender_id: string
          trip_invite_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          sender_id?: string
          trip_invite_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_invite_messages_trip_invite_id_fkey"
            columns: ["trip_invite_id"]
            isOneToOne: false
            referencedRelation: "trip_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_invites: {
        Row: {
          created_at: string
          id: string
          member_limit: number
          post_id: string
          route_summary: string | null
          start_date: string | null
          trip_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          member_limit?: number
          post_id: string
          route_summary?: string | null
          start_date?: string | null
          trip_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          member_limit?: number
          post_id?: string
          route_summary?: string | null
          start_date?: string | null
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_invites_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_invites_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_join_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          requester_id: string
          status: string
          trip_invite_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          requester_id: string
          status?: string
          trip_invite_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          requester_id?: string
          status?: string
          trip_invite_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_join_requests_trip_invite_id_fkey"
            columns: ["trip_invite_id"]
            isOneToOne: false
            referencedRelation: "trip_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_reviews: {
        Row: {
          created_at: string
          id: string
          images: string[] | null
          rating: number
          review_text: string | null
          trip_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          images?: string[] | null
          rating: number
          review_text?: string | null
          trip_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          images?: string[] | null
          rating?: number
          review_text?: string | null
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_reviews_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          budget: number | null
          created_at: string
          description: string | null
          end_date: string | null
          end_location: string
          estimated_fuel_cost: number | null
          fuel_price: number | null
          fuel_type: string | null
          id: string
          is_public: boolean | null
          mileage: number | null
          share_image: string | null
          share_slug: string | null
          start_date: string | null
          start_location: string
          status: string | null
          title: string
          total_distance: number | null
          travelers: number | null
          trip_data: Json | null
          updated_at: string
          user_id: string
          vehicle_type: string | null
        }
        Insert: {
          budget?: number | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          end_location: string
          estimated_fuel_cost?: number | null
          fuel_price?: number | null
          fuel_type?: string | null
          id?: string
          is_public?: boolean | null
          mileage?: number | null
          share_image?: string | null
          share_slug?: string | null
          start_date?: string | null
          start_location: string
          status?: string | null
          title: string
          total_distance?: number | null
          travelers?: number | null
          trip_data?: Json | null
          updated_at?: string
          user_id: string
          vehicle_type?: string | null
        }
        Update: {
          budget?: number | null
          created_at?: string
          description?: string | null
          end_date?: string | null
          end_location?: string
          estimated_fuel_cost?: number | null
          fuel_price?: number | null
          fuel_type?: string | null
          id?: string
          is_public?: boolean | null
          mileage?: number | null
          share_image?: string | null
          share_slug?: string | null
          start_date?: string | null
          start_location?: string
          status?: string | null
          title?: string
          total_distance?: number | null
          travelers?: number | null
          trip_data?: Json | null
          updated_at?: string
          user_id?: string
          vehicle_type?: string | null
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          id: string
          user_id: string
        }
        Insert: {
          awarded_at?: string
          badge_id: string
          id?: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "biker_badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
        }
        Update: {
          [_ in never]: never
        }
        Relationships: []
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vibe_ratings: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rated_user_id: string
          rater_id: string
          rating: number
          trip_id: string
          vibe_tags: string[] | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rated_user_id: string
          rater_id: string
          rating: number
          trip_id: string
          vibe_tags?: string[] | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rated_user_id?: string
          rater_id?: string
          rating?: number
          trip_id?: string
          vibe_tags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "vibe_ratings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      waypoints: {
        Row: {
          address: string | null
          coordinates: unknown
          created_at: string
          description: string | null
          estimated_cost: string | null
          estimated_time: string | null
          id: string
          name: string
          stop_order: number
          trip_id: string
          waypoint_type: string | null
        }
        Insert: {
          address?: string | null
          coordinates?: unknown
          created_at?: string
          description?: string | null
          estimated_cost?: string | null
          estimated_time?: string | null
          id?: string
          name: string
          stop_order: number
          trip_id: string
          waypoint_type?: string | null
        }
        Update: {
          address?: string | null
          coordinates?: unknown
          created_at?: string
          description?: string | null
          estimated_cost?: string | null
          estimated_time?: string | null
          id?: string
          name?: string
          stop_order?: number
          trip_id?: string
          waypoint_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waypoints_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_api_usage: {
        Args: { p_days?: number }
        Returns: { count: number; day: string; fn: string }[]
      }
      admin_suspended_users: {
        Args: never
        Returns: {
          avatar_url: string | null
          banned_until: string
          full_name: string | null
          user_id: string
        }[]
      }
      arrive_safe: {
        Args: { p_place?: string; p_ride: string }
        Returns: Json
      }
      begin_ride: {
        Args: {
          p_dest?: Json
          p_expected_at?: string
          p_title?: string
          p_trip_id?: string
        }
        Returns: Json
      }
      can_review_listing: {
        Args: { p_listing: string }
        Returns: boolean
      }
      are_friends: {
        Args: { _user_id_1: string; _user_id_2: string }
        Returns: boolean
      }
      consume_api_quota: {
        Args: { p_fn: string; p_limit: number; p_user_id: string }
        Returns: boolean
      }
      consume_global_quota: { Args: { p_fn: string }; Returns: number }
      consume_guest_quota: {
        Args: { p_fn: string; p_key: string; p_limit: number }
        Returns: boolean
      }
      event_lifecycle: {
        Args: { end_date: string; start_date: string }
        Returns: string
      }
      add_live_checkin: {
        Args: { p_lat?: number; p_lng?: number; p_ride: string; p_text: string }
        Returns: string
      }
      create_watch_link: { Args: { p_label: string }; Returns: string }
      get_live_watch: { Args: { p_token: string }; Returns: Json }
      revoke_watch_link: { Args: { p_id: string }; Returns: undefined }
      end_live_ride: { Args: { p_ride: string }; Returns: undefined }
      is_live_ride_member: { Args: { p_ride: string }; Returns: boolean }
      join_live_ride: { Args: { p_code: string }; Returns: string }
      leave_live_ride: { Args: { p_ride: string }; Returns: undefined }
      my_active_live_ride: { Args: never; Returns: string }
      start_live_ride: { Args: { p_title?: string; p_trip_id: string }; Returns: Json }
      update_live_ride_route: {
        Args: { p_ride: string; p_route: Json; p_version: number }
        Returns: number
      }
      add_live_ride_stop: {
        Args: { p_ride: string; p_version: number; p_route: Json; p_stops: Json; p_regroup: number[] }
        Returns: number
      }
      repair_live_ride_route: {
        Args: { p_ride: string; p_route: Json }
        Returns: number
      }
      update_live_position: {
        Args: {
          p_accuracy: number
          p_battery?: number
          p_charging?: boolean
          p_lat: number
          p_lng: number
          p_recorded_at: string
          p_ride: string
        }
        Returns: undefined
      }
      register_push_device: {
        Args: { p_lat?: number; p_lng?: number; p_platform?: string; p_rich?: boolean; p_token: string }
        Returns: undefined
      }
      unregister_push_device: { Args: { p_token: string }; Returns: undefined }
      get_shared_trip: {
        Args: { p_slug: string }
        Returns: Json
      }
      get_post_view_counts: {
        Args: { _post_ids: string[] }
        Returns: {
          post_id: string
          views: number
        }[]
      }
      get_user_vibe_score: {
        Args: { _user_id: string }
        Returns: {
          avg_rating: number
          top_tags: string[]
          total_ratings: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_community_moderator: {
        Args: { _community_id: string; _user_id: string }
        Returns: boolean
      }
      count_story_view: {
        Args: { p_story: string }
        Returns: undefined
      }
      explorer_matches: {
        Args: never
        Returns: {
          avatar_url: string | null
          end_date: string
          friendship: string | null
          full_name: string | null
          is_verified: boolean
          location: string | null
          my_window_id: string
          note: string | null
          overlap_days: number
          overlap_end: string
          overlap_start: string
          score: number
          shared_interests: string[]
          shared_states: string[]
          start_date: string
          states: string[]
          travel_mode: string
          user_id: string
          window_id: string
        }[]
      }
      is_blocked_between: {
        Args: { _a: string; _b: string }
        Returns: boolean
      }
      is_club_admin: {
        Args: { _community_id: string; _user_id: string }
        Returns: boolean
      }
      is_club_member: {
        Args: { _community_id: string; _user_id: string }
        Returns: boolean
      }
      can_reply_to: {
        Args: { _parent: string; _post: string }
        Returns: boolean
      }
      can_see_club: {
        Args: { _community_id: string }
        Returns: boolean
      }
      can_manage_event: {
        Args: { _event_id: string }
        Returns: boolean
      }
      can_see_event: {
        Args: { _event_id: string }
        Returns: boolean
      }
      set_convoy_route: {
        Args: { p_event_id: string; p_trip_id: string | null }
        Returns: undefined
      }
      start_convoy_ride: { Args: { p_event_id: string }; Returns: Json }
      join_convoy_ride: { Args: { p_event_id: string }; Returns: string }
      convoy_live_ride: { Args: { p_event_id: string }; Returns: Json }
      can_rsvp_event: {
        Args: { _event_id: string }
        Returns: boolean
      }
      is_conversation_participant: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: boolean
      }
      is_trip_invite_participant: {
        Args: { _invite_id: string; _user_id: string }
        Returns: boolean
      }
      record_listing_view: {
        Args: { p_listing: string }
        Returns: undefined
      }
      reply_to_listing_review: {
        Args: { p_reply: string; p_review: string }
        Returns: undefined
      }
      review_host_verification: {
        Args: { p_approve: boolean; p_checks?: string[]; p_reason?: string; p_request: string }
        Returns: undefined
      }
      revoke_host_verification: {
        Args: { p_listing: string; p_reason: string }
        Returns: undefined
      }
      set_enquiry_status: {
        Args: { p_enquiry: string; p_status: string }
        Returns: undefined
      }
      review_listing_claim: {
        Args: { p_approve: boolean; p_claim: string }
        Returns: undefined
      }
      resolve_report: {
        Args: { p_action: string; p_note?: string; p_report: string }
        Returns: number
      }
      search_riders: {
        Args: { q: string }
        Returns: {
          avatar_url: string | null
          friendship: string
          full_name: string
          is_verified: boolean
          location: string | null
          mutual_count: number
          request_id: string | null
          shared_club: string | null
          user_id: string
        }[]
      }
      shared_trip_count: {
        Args: { p_user: string }
        Returns: number
      }
      suspend_user: {
        Args: { p_days: number; p_report?: string; p_user: string }
        Returns: string
      }
      match_kb_chunks: {
        Args: {
          match_count?: number
          min_similarity?: number
          query_embedding: string
        }
        Returns: {
          chunk_id: string
          content: string
          document_id: string
          similarity: number
          source_kind: string
          title: string
          url: string
        }[]
      }
      nearby_destinations: {
        Args: { _destination_id: string; _radius_km?: number }
        Returns: {
          added_by: string | null
          best_time: string | null
          biker_friendly: boolean | null
          category: string
          confirmations: number
          coordinates: unknown
          created_at: string
          description: string | null
          discovery_status: string
          duration: string | null
          entry_fee: string | null
          highlights: string[] | null
          id: string
          image_credits: Json
          images: string[] | null
          is_featured: boolean | null
          location: string
          name: string
          rating: number | null
          review_count: number | null
          slug: string
          state: string | null
          updated_at: string
          verification: string
          verified_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "destinations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      slugify: { Args: { _text: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "moderator" | "vendor" | "user"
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
      app_role: ["admin", "moderator", "vendor", "user"],
    },
  },
} as const
