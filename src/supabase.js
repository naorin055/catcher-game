import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://wpktjujxkryhxbxnslkf.supabase.co'
const SUPABASE_KEY = 'sb_publishable_-x6gbZ9FC0TBSYA4WoFVxg_ahLG7mOH'

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
)

