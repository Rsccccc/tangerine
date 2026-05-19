import { Modal } from '@/components/ui/Modal';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert, FlatList, Pressable, RefreshControl,
    StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';

type UserRole = 'owner' | 'admin' | 'user';

interface UserRecord {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  created_at: string;
}

const ROLE_CONFIG: Record<UserRole, { color: string; label: string; icon: string }> = {
  owner: { color: '#7C3AED', label: 'Owner',  icon: '' },
  admin: { color: '#059669', label: 'Admin',  icon: '' },
  user:  { color: '#3B82F6', label: 'User',   icon: '' },
};

export default function AdminUsersScreen() {
  const { user: currentUser, updateUserRole } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    const { data } = await supabase
      .from('users')
      .select('id, username, display_name, role, created_at')
      .order('created_at', { ascending: false });
    if (data) setUsers(data as UserRecord[]);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const filtered = users.filter(
    (u) =>
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.display_name.toLowerCase().includes(search.toLowerCase())
  );

  const handleRoleChange = async (newRole: UserRole) => {
    if (!selectedUser) return;
    if (selectedUser.id === currentUser?.id) {
      Alert.alert('Error', "You can't change your own role");
      return;
    }
    if (newRole === 'owner') {
      Alert.alert('Error', 'Cannot assign owner role to other users');
      return;
    }
    setSaving(true);
    const { error } = await updateUserRole(selectedUser.id, newRole);
    setSaving(false);
    if (error) {
      Alert.alert('Error', error);
    } else {
      setSelectedUser(null);
      fetchUsers();
      Alert.alert('Success', `${selectedUser.username} is now ${newRole}`);
    }
  };

  const isOwner = currentUser?.role === 'owner';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Search */}
      <View style={[styles.toolbar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBar, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <Text style={{ fontSize: 16, color: colors.textSecondary }}>⌕</Text>
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search users..."
            placeholderTextColor={colors.textSecondary}
          />
        </View>
      </View>

      {!isOwner && (
        <View style={[styles.notice, { backgroundColor: '#FEF9C3', borderColor: '#FDE047' }]}>
          <Text style={styles.noticeText}>Only the owner can change user roles</Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchUsers(); }} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
        renderItem={({ item: u }) => {
          const roleCfg = ROLE_CONFIG[u.role];
          const isSelf = u.id === currentUser?.id;
          return (
            <Pressable
              onPress={() => isOwner && !isSelf && setSelectedUser(u)}
              style={({ pressed }) => [
                styles.userRow,
                { backgroundColor: colors.card, shadowColor: colors.shadow, opacity: pressed && isOwner && !isSelf ? 0.85 : 1 },
              ]}>
              <View style={[styles.avatar, { backgroundColor: roleCfg.color }]}>
                <Text style={styles.avatarText}>{u.username?.[0]?.toUpperCase() ?? 'U'}</Text>
              </View>
              <View style={styles.userInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.displayName, { color: colors.text }]}>{u.username}</Text>
                  {isSelf && <Text style={[styles.youBadge, { color: colors.primary }]}>(you)</Text>}
                </View>
                <Text style={[styles.username, { color: colors.textSecondary }]}>@{u.username}</Text>
                <Text style={[styles.joinDate, { color: colors.textSecondary }]}>
                  Joined {new Date(u.created_at).toLocaleDateString()}
                </Text>
              </View>
              <View style={[styles.roleBadge, { backgroundColor: roleCfg.color + '20', borderColor: roleCfg.color }]}>
                <Text style={[styles.roleText, { color: roleCfg.color }]}>
                  {roleCfg.label}
                </Text>
              </View>
              {isOwner && !isSelf && (
                <Text style={{ color: colors.textSecondary, paddingLeft: 4 }}>›</Text>
              )}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No users found</Text>
          </View>
        }
      />

      {/* Role change modal */}
      <Modal
        visible={!!selectedUser}
        onClose={() => setSelectedUser(null)}
        title={`Change Role — ${selectedUser?.username}`}
        scrollable={false}>
        <View style={styles.roleOptions}>
          {(['admin', 'user'] as UserRole[]).map((role) => {
            const cfg = ROLE_CONFIG[role];
            const isCurrent = selectedUser?.role === role;
            return (
              <Pressable
                key={role}
                onPress={() => handleRoleChange(role)}
                style={({ pressed }) => [
                  styles.roleOption,
                  {
                    backgroundColor: isCurrent ? cfg.color + '15' : colors.backgroundElement,
                    borderColor: isCurrent ? cfg.color : colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.roleOptionLabel, { color: colors.text }]}>{cfg.label}</Text>
                  <Text style={[styles.roleOptionDesc, { color: colors.textSecondary }]}>
                    {role === 'admin' ? 'Can manage products and inventory' : 'Regular customer access only'}
                  </Text>
                </View>
                {isCurrent && (
                  <View style={[styles.currentBadge, { backgroundColor: cfg.color }]}>
                    <Text style={styles.currentText}>Current</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbar: { flexDirection: 'row', padding: Spacing.two, borderBottomWidth: 1 },
  searchBar: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: BorderRadius.full, paddingHorizontal: Spacing.two, borderWidth: 1, height: 38, gap: 6 },
  searchInput: { flex: 1, fontSize: 14 },
  notice: { margin: Spacing.two, borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.two },
  noticeText: { fontSize: 13, color: '#92400E' },
  list: { padding: Spacing.two, gap: Spacing.two },
  userRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderRadius: BorderRadius.lg, padding: Spacing.two,
    shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  userInfo: { flex: 1 },
  displayName: { fontSize: 15, fontWeight: '700' },
  youBadge: { fontSize: 12, fontWeight: '600' },
  username: { fontSize: 12 },
  joinDate: { fontSize: 11, marginTop: 2 },
  roleBadge: { borderRadius: BorderRadius.full, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 4 },
  roleText: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', padding: Spacing.six },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 15, marginTop: Spacing.two },
  roleOptions: { gap: Spacing.two },
  roleOption: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: BorderRadius.lg, borderWidth: 1.5, padding: Spacing.three },
  roleOptionIcon: { fontSize: 24 },
  roleOptionLabel: { fontSize: 16, fontWeight: '700' },
  roleOptionDesc: { fontSize: 12, marginTop: 2 },
  currentBadge: { borderRadius: BorderRadius.full, paddingHorizontal: 8, paddingVertical: 3 },
  currentText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});
