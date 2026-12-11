import { createClient } from '@supabase/supabase-js'
import { hasSupabaseConfig, publicEnv } from './env'

// Solo usa la URL y publishable key públicas. No incorporar service_role al cliente web.
export const supabase = hasSupabaseConfig
  ? createClient(publicEnv.VITE_SUPABASE_URL!, publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY!)
  : null
