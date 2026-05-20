import { Modal } from '@/components/ui/Modal';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Image as ExpoImage } from 'expo-image';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert, FlatList, Pressable, RefreshControl,
    StyleSheet, Text, TextInput, View
} from 'react-native';

const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff', input: '#fffff5',
  notice: '#fff8a0',
};

type UserRole = 'owner' | 'admin' | 'user';

interface UserRecord {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  created_at: string;
  avatar_url?: string | null;
  is_restricted?: boolean;
  restricted_until?: string | null;
  restriction_reason?: string | null;
}

const ROLE_CONFIG: Record<UserRole, { color: string; label: string; icon: string }> = {
  owner: { color: C.deep, label: 'Owner',  icon: '' },
  admin: { color: C.amber, label: 'Admin',  icon: '' },
  user:  { color: C.muted, label: 'User',   icon: '' },
};

export default function AdminUsersScreen() {
  const { user: currentUser, updateUserRole } = useAuth();

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [saving, setSaving] = useState(false);
  
  // Restriction modal state
  const [restrictUser, setRestrictUser] = useState<UserRecord | null>(null);
  const [restrictDuration, setRestrictDuration] = useState('7'); // days
  const [restrictReason, setRestrictReason] = useState('');
  const [restrictPermanent, setRestrictPermanent] = useState(false);
  const [restricting, setRestricting] = useState(false);

  const fetchUsers = useCallback(async () => {
    const { data } = await supabase
      .from('users')
      .select('id, username, display_name, role, created_at, avatar_url, is_restricted, restricted_until, restriction_reason')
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

  const handleRestrictUser = async () => {
    if (!restrictUser || !currentUser) return;
    
    if (!restrictReason.trim()) {
      Alert.alert('Required', 'Please provide a reason for the restriction');
      return;
    }
    
    setRestricting(true);
    
    // Calculate restricted_until date
    let restrictedUntil: string | null = null;
    if (!restrictPermanent) {
      const days = parseInt(restrictDuration) || 7;
      const until = new Date();
      until.setDate(until.getDate() + days);
      restrictedUntil = until.toISOString();
    }
    
    const { data, error } = await supabase.rpc('fn_restrict_user', {
      p_admin_id: currentUser.id,
      p_target_user_id: restrictUser.id,
      p_restricted_until: restrictedUntil,
      p_reason: restrictReason.trim(),
    });
    
    setRestricting(false);
    
    if (error) {
      Alert.alert('Error', error.message);
    } else if (data && data[0]) {
      if (data[0].success) {
        Alert.alert('Success', `${restrictUser.username} has been restricted`);
        setRestrictUser(null);
        setRestrictReason('');
        setRestrictDuration('7');
        setRestrictPermanent(false);
        fetchUsers();
      } else {
        Alert.alert('Error', data[0].message);
      }
    }
  };

  const handleUnrestrictUser = async (user: UserRecord) => {
    if (!currentUser) return;
    
    Alert.alert(
      'Unrestrict User',
      `Remove restriction from ${user.username}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unrestrict',
          onPress: async () => {
            const { data, error } = await supabase.rpc('fn_unrestrict_user', {
              p_admin_id: currentUser.id,
              p_target_user_id: user.id,
            });
            
            if (error) {
              Alert.alert('Error', error.message);
            } else if (data && data[0]) {
              if (data[0].success) {
                Alert.alert('Success', `${user.username} has been unrestricted`);
                fetchUsers();
              } else {
                Alert.alert('Error', data[0].message);
              }
            }
          },
        },
      ]
    );
  };

  const canRestrictUser = (targetUser: UserRecord) => {
    if (!currentUser || targetUser.id === currentUser.id) return false;
    if (currentUser.role === 'owner') return true;
    if (currentUser.role === 'admin' && targetUser.role === 'user') return true;
    return false;
  };

  const isOwner = currentUser?.role === 'owner';

  return (
    <View style={styles.root}>
      {/* Search */}
      <View style={styles.toolbar}>
        <View style={styles.searchBar}>
          <Text style={{ fontSize: 16, color: C.muted }}>⌕</Text>
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search users..."
            placeholderTextColor={C.muted}
          />
        </View>
      </View>

      {!isOwner && (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>Only the owner can change user roles</Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(u) => u.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchUsers(); }} tintColor={C.amber} />}
        contentContainerStyle={styles.list}
        renderItem={({ item: u }) => {
          const roleCfg = ROLE_CONFIG[u.role];
          const isSelf = u.id === currentUser?.id;
          const canRestrict = canRestrictUser(u);
          const isRestricted = u.is_restricted && (
            !u.restricted_until || new Date(u.restricted_until) > new Date()
          );
          
          return (
            <View style={styles.userRow}>
              <View style={[styles.avatar, { backgroundColor: roleCfg.color }]}>
                {u.avatar_url ? (
                  <ExpoImage 
                    source={{ uri: u.avatar_url }} 
                    style={styles.avatarImage}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={styles.avatarText}>{u.username?.[0]?.toUpperCase() ?? 'U'}</Text>
                )}
              </View>
              <View style={styles.userInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.displayName}>{u.username}</Text>
                  {isSelf && <Text style={styles.youBadge}>(you)</Text>}
                  {isRestricted && (
                    <View style={styles.restrictedBadge}>
                      <Text style={styles.restrictedText}>RESTRICTED</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.username}>@{u.username}</Text>
                <Text style={styles.joinDate}>
                  Joined {new Date(u.created_at).toLocaleDateString()}
                </Text>
                {isRestricted && u.restricted_until && (
                  <Text style={styles.restrictInfo}>
                    Until: {new Date(u.restricted_until).toLocaleDateString()}
                  </Text>
                )}
                {isRestricted && !u.restricted_until && (
                  <Text style={styles.restrictInfo}>Permanently restricted</Text>
                )}
              </View>
              <View style={{ gap: 6 }}>
                <View style={[styles.roleBadge, { backgroundColor: roleCfg.color + '20', borderColor: roleCfg.color }]}>
                  <Text style={[styles.roleText, { color: roleCfg.color }]}>
                    {roleCfg.label}
                  </Text>
                </View>
                {canRestrict && (
                  isRestricted ? (
                    <Pressable 
                      onPress={() => handleUnrestrictUser(u)}
                      style={styles.unrestrictBtn}>
                      <Text style={styles.unrestrictBtnText}>Unrestrict</Text>
                    </Pressable>
                  ) : (
                    <Pressable 
                      onPress={() => setRestrictUser(u)}
                      style={styles.restrictBtn}>
                      <Text style={styles.restrictBtnText}>Restrict</Text>
                    </Pressable>
                  )
                )}
                {isOwner && !isSelf && (
                  <Pressable onPress={() => setSelectedUser(u)} style={styles.changeRoleBtn}>
                    <Text style={styles.changeRoleBtnText}>Change Role</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No users found</Text>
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
                    backgroundColor: isCurrent ? cfg.color + '15' : C.input,
                    borderColor: isCurrent ? cfg.color : C.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.roleOptionLabel}>{cfg.label}</Text>
                  <Text style={styles.roleOptionDesc}>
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

      {/* Restrict user modal */}
      <Modal
        visible={!!restrictUser}
        onClose={() => {
          setRestrictUser(null);
          setRestrictReason('');
          setRestrictDuration('7');
          setRestrictPermanent(false);
        }}
        title={`Restrict User — ${restrictUser?.username}`}
        scrollable={false}>
        <View style={{ gap: 16 }}>
          <Text style={styles.modalDesc}>
            Restricted users will not be able to log in until the restriction expires or is removed.
          </Text>

          {/* Duration */}
          <View>
            <Text style={styles.label}>Restriction Duration</Text>
            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() => setRestrictPermanent(false)}
                style={[styles.durationOption, !restrictPermanent && styles.durationOptionActive]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.durationLabel, !restrictPermanent && styles.durationLabelActive]}>
                    Temporary
                  </Text>
                  {!restrictPermanent && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <TextInput
                        style={styles.durationInput}
                        value={restrictDuration}
                        onChangeText={setRestrictDuration}
                        keyboardType="number-pad"
                        placeholder="7"
                        placeholderTextColor={C.muted}
                      />
                      <Text style={{ color: C.text, fontSize: 14 }}>days</Text>
                    </View>
                  )}
                </View>
                {!restrictPermanent && (
                  <View style={[styles.currentBadge, { backgroundColor: C.amber }]}>
                    <Text style={styles.currentText}>Selected</Text>
                  </View>
                )}
              </Pressable>

              <Pressable
                onPress={() => setRestrictPermanent(true)}
                style={[styles.durationOption, restrictPermanent && styles.durationOptionActive]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.durationLabel, restrictPermanent && styles.durationLabelActive]}>
                    Permanent
                  </Text>
                  <Text style={styles.durationDesc}>User must be manually unrestricted</Text>
                </View>
                {restrictPermanent && (
                  <View style={[styles.currentBadge, { backgroundColor: '#DC2626' }]}>
                    <Text style={styles.currentText}>Selected</Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          {/* Reason */}
          <View>
            <Text style={styles.label}>Reason for Restriction *</Text>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
              value={restrictReason}
              onChangeText={setRestrictReason}
              placeholder="e.g., Violation of terms of service, inappropriate behavior..."
              placeholderTextColor={C.muted}
              multiline
            />
          </View>

          {/* Actions */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              onPress={() => {
                setRestrictUser(null);
                setRestrictReason('');
                setRestrictDuration('7');
                setRestrictPermanent(false);
              }}
              style={[styles.modalBtn, styles.modalBtnCancel]}>
              <Text style={styles.modalBtnCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleRestrictUser}
              disabled={restricting}
              style={[styles.modalBtn, styles.modalBtnRestrict, restricting && { opacity: 0.6 }]}>
              {restricting ? (
                <Text style={styles.modalBtnRestrictText}>Restricting...</Text>
              ) : (
                <Text style={styles.modalBtnRestrictText}>Restrict User</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  toolbar: { 
    flexDirection: 'row', 
    padding: Spacing.two, 
    borderBottomWidth: 1, 
    borderBottomColor: C.border,
    backgroundColor: C.card,
  },
  searchBar: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'center', 
    borderRadius: BorderRadius.full, 
    paddingHorizontal: Spacing.two, 
    borderWidth: 1.5, 
    borderColor: C.border,
    backgroundColor: C.input,
    height: 40, 
    gap: 6 
  },
  searchInput: { flex: 1, fontSize: 14, color: C.text },
  notice: { 
    margin: Spacing.two, 
    borderRadius: BorderRadius.md, 
    borderWidth: 1, 
    borderColor: C.border,
    backgroundColor: C.notice,
    padding: Spacing.two 
  },
  noticeText: { fontSize: 13, color: C.text },
  list: { padding: Spacing.two, gap: Spacing.two },
  userRow: {
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: Spacing.two,
    borderRadius: BorderRadius.lg, 
    padding: Spacing.two,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.06, 
    shadowRadius: 6, 
    elevation: 2,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: 44, height: 44, borderRadius: 22 },
  avatarText: { color: C.white, fontWeight: '800', fontSize: 18 },
  userInfo: { flex: 1 },
  displayName: { fontSize: 15, fontWeight: '700', color: C.text },
  youBadge: { fontSize: 12, fontWeight: '600', color: C.amber },
  username: { fontSize: 12, color: C.muted },
  joinDate: { fontSize: 11, marginTop: 2, color: C.muted },
  restrictedBadge: { 
    backgroundColor: '#DC2626', 
    paddingHorizontal: 6, 
    paddingVertical: 2, 
    borderRadius: BorderRadius.sm 
  },
  restrictedText: { color: C.white, fontSize: 10, fontWeight: '800' },
  restrictInfo: { fontSize: 11, color: '#DC2626', marginTop: 2, fontWeight: '600' },
  roleBadge: { borderRadius: BorderRadius.full, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 4 },
  roleText: { fontSize: 12, fontWeight: '700' },
  restrictBtn: { 
    backgroundColor: '#FEE2E2', 
    borderRadius: BorderRadius.sm, 
    paddingHorizontal: 10, 
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#DC2626',
  },
  restrictBtnText: { fontSize: 11, fontWeight: '700', color: '#DC2626', textAlign: 'center' },
  unrestrictBtn: { 
    backgroundColor: '#D1FAE5', 
    borderRadius: BorderRadius.sm, 
    paddingHorizontal: 10, 
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#059669',
  },
  unrestrictBtnText: { fontSize: 11, fontWeight: '700', color: '#059669', textAlign: 'center' },
  changeRoleBtn: { 
    backgroundColor: '#DBEAFE', 
    borderRadius: BorderRadius.sm, 
    paddingHorizontal: 10, 
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#2563EB',
  },
  changeRoleBtnText: { fontSize: 11, fontWeight: '700', color: '#2563EB', textAlign: 'center' },
  empty: { alignItems: 'center', padding: Spacing.six },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 15, marginTop: Spacing.two, color: C.muted },
  roleOptions: { gap: Spacing.two },
  roleOption: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: Spacing.two, 
    borderRadius: BorderRadius.lg, 
    borderWidth: 1.5, 
    padding: Spacing.three 
  },
  roleOptionIcon: { fontSize: 24 },
  roleOptionLabel: { fontSize: 16, fontWeight: '700', color: C.text },
  roleOptionDesc: { fontSize: 12, marginTop: 2, color: C.muted },
  currentBadge: { borderRadius: BorderRadius.full, paddingHorizontal: 8, paddingVertical: 3 },
  currentText: { color: C.white, fontSize: 11, fontWeight: '700' },
  
  // Restriction modal
  modalDesc: { fontSize: 13, color: C.muted, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: C.text, marginBottom: 8 },
  input: {
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: BorderRadius.md,
    backgroundColor: C.input,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: C.text,
  },
  durationOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.input,
    padding: Spacing.two,
  },
  durationOptionActive: {
    borderColor: C.amber,
    backgroundColor: C.amber + '10',
  },
  durationLabel: { fontSize: 15, fontWeight: '700', color: C.text },
  durationLabelActive: { color: C.deep },
  durationDesc: { fontSize: 12, color: C.muted, marginTop: 2 },
  durationInput: {
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: BorderRadius.sm,
    backgroundColor: C.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 14,
    color: C.text,
    width: 60,
    textAlign: 'center',
  },
  modalBtn: {
    flex: 1,
    borderRadius: BorderRadius.full,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalBtnCancel: {
    backgroundColor: C.input,
    borderWidth: 1.5,
    borderColor: C.border,
  },
  modalBtnCancelText: { fontSize: 14, fontWeight: '700', color: C.text },
  modalBtnRestrict: {
    backgroundColor: '#DC2626',
  },
  modalBtnRestrictText: { fontSize: 14, fontWeight: '700', color: C.white },
});
