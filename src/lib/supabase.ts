import { getItem, setItem, removeItem } from '@/lib/storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://xjszwffjtnhutxzmemcy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_E1bPYgTX56f5yYpDu0dvrQ_dhAM9yiv';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: { getItem, setItem, removeItem },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
