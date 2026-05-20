import { getItem, removeItem, setItem } from '@/lib/storage';
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react';

import { supabase } from '@/lib/supabase';

export type UserRole = 'owner' | 'admin' | 'user';

export interface AppUser {
  id: string;
  username: string;
  email?: string;
  display_name: string;
  role: UserRole;
  avatar_url?: string | null;
  phone?: string | null;
  address?: string | null;
  is_restricted?: boolean;
  restricted_until?: string | null;
  restriction_reason?: string | null;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<{ error?: string }>;
  register: (
    username: string,
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  updateUserRole: (targetUserId: string, newRole: UserRole) => Promise<{ error?: string }>;
  refreshUser: () => Promise<void>;
  updateAvatar: (base64Uri: string) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => ({}),
  register: async () => ({}),
  logout: async () => {},
  updateUserRole: async () => ({}),
  refreshUser: async () => {},
  updateAvatar: async () => ({}),
});

const USER_STORAGE_KEY = '@tangerine_user';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStoredUser();
  }, []);

  const loadStoredUser = async () => {
    try {
      const stored = await getItem(USER_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Validate it's a real user object before trusting it
        if (parsed?.id && parsed?.username) {
          setUser(parsed);
        } else {
          await removeItem(USER_STORAGE_KEY); // clear invalid data
        }
      }
    } catch {
      await removeItem(USER_STORAGE_KEY); // clear corrupted data
    } finally {
      setLoading(false);
    }
  };

  const saveUser = async (u: AppUser) => {
    setUser(u);
    await setItem(USER_STORAGE_KEY, JSON.stringify(u));
  };

  /**
   * Login with username OR email + password.
   * Calls fn_authenticate(p_identifier, p_password) on Supabase.
   */
  const login = useCallback(async (identifier: string, password: string) => {
    try {
      console.log('[fn_authenticate] calling with identifier:', identifier);
      const { data, error } = await supabase.rpc('fn_authenticate', {
        p_identifier: identifier,   // username OR email
        p_password: password,
      });

      console.log('[fn_authenticate] response - data:', JSON.stringify(data), 'error:', JSON.stringify(error));

      if (error) {
        console.error('[fn_authenticate] error:', error);
        return { error: error.message };
      }
      if (!data || data.length === 0) {
        console.log('[fn_authenticate] no data returned');
        return { error: 'Invalid username / email or password' };
      }

      const u = data[0] as AppUser;
      console.log('[fn_authenticate] user object:', JSON.stringify(u));
      
      // Check if user is restricted
      if (u.is_restricted) {
        const restrictedUntil = u.restricted_until ? new Date(u.restricted_until) : null;
        const now = new Date();
        
        // Check if restriction has expired
        if (restrictedUntil && restrictedUntil > now) {
          const dateStr = restrictedUntil.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          });
          return { 
            error: `Your account has been restricted until ${dateStr}.\n\nReason: ${u.restriction_reason || 'No reason provided'}` 
          };
        } else if (!restrictedUntil) {
          // Permanent restriction
          return { 
            error: `Your account has been permanently restricted.\n\nReason: ${u.restriction_reason || 'No reason provided'}` 
          };
        }
        // If restriction expired, continue with login (admin should unrestrict manually, but allow login)
      }
      
      await saveUser(u);
      return {};
    } catch (e: any) {
      console.error('[fn_authenticate] exception:', e);
      return { error: e.message ?? 'Login failed' };
    }
  }, []);

  /**
   * Register a new account.
   * Calls fn_register(p_username, p_email, p_password, p_display_name) on Supabase.
   * displayName defaults to username if not provided.
   */
  const register = useCallback(
    async (username: string, email: string, password: string, displayName?: string) => {
      try {
        console.log('[fn_register] calling with', { username, email, displayName });
        const { data, error } = await supabase.rpc('fn_register', {
          p_username: username,
          p_email: email,
          p_password: password,
          p_display_name: displayName ?? username,
        });
        console.log('[fn_register] data=', JSON.stringify(data), 'error=', JSON.stringify(error));

        if (error) return { error: error.message };
        if (!data || data.length === 0) return { error: 'Registration failed – no user returned' };

        const u = data[0] as AppUser;
        await saveUser(u);
        return {};
      } catch (e: any) {
        console.log('[fn_register] exception:', e);
        return { error: e.message ?? 'Registration failed' };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setUser(null);
    await removeItem(USER_STORAGE_KEY);
  }, []);

  const updateUserRole = useCallback(
    async (targetUserId: string, newRole: UserRole) => {
      if (!user || user.role !== 'owner') {
        return { error: 'Only the owner can change user roles' };
      }
      try {
        const { error } = await supabase.rpc('fn_update_user_role', {
          p_owner_id: user.id,
          p_target_user_id: targetUserId,
          p_new_role: newRole,
        });
        if (error) return { error: error.message };
        return {};
      } catch (e: any) {
        return { error: e.message ?? 'Failed to update role' };
      }
    },
    [user]
  );

  const refreshUser = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('users')
      .select('id, username, email, display_name, role, avatar_url, phone, address')
      .eq('id', user.id)
      .single();
    if (data) await saveUser(data as AppUser);
  }, [user]);

  const updateAvatar = useCallback(async (base64Uri: string) => {
    if (!user) return { error: 'Not logged in' };
    try {
      const { error } = await supabase
        .from('users')
        .update({ avatar_url: base64Uri })
        .eq('id', user.id);
      if (error) return { error: error.message };
      // Update local state immediately
      const updated = { ...user, avatar_url: base64Uri };
      await saveUser(updated);
      return {};
    } catch (e: any) {
      return { error: e.message ?? 'Failed to update avatar' };
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateUserRole, refreshUser, updateAvatar }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
