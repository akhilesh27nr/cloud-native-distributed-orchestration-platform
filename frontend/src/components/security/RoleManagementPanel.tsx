import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchUsers, assignUserRole, updateUserStatus } from '../../api/security';
import type { UserRepresentation } from '../../api/security';
import { ShieldAlert, Users, Shield, UserX, UserCheck, Plus, Check } from 'lucide-react';

export const RoleManagementPanel: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<UserRepresentation | null>(null);
  const [newRole, setNewRole] = useState('');

  const { data: users, isLoading, isError } = useQuery({
    queryKey: ['security', 'users'],
    queryFn: fetchUsers,
    retry: false
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, enabled }: { userId: string, enabled: boolean }) => updateUserStatus(userId, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['security', 'users'] });
    }
  });

  const roleMutation = useMutation({
    mutationFn: ({ userId, roleName }: { userId: string, roleName: string }) => assignUserRole(userId, roleName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['security', 'users'] });
      setNewRole('');
    }
  });

  if (isError) {
    return (
      <div className="flex flex-col justify-center items-center h-64 border border-rose-900/50 rounded-lg bg-rose-900/10 text-rose-400 p-8 text-center">
        <ShieldAlert size={48} className="mb-4 opacity-50 text-rose-500" />
        <h3 className="text-lg font-semibold mb-2">Insufficient Privileges</h3>
        <p className="text-sm opacity-80">
          You do not have the required role (PLATFORM_ADMIN) to manage users and roles.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64 border border-zinc-800 rounded-lg bg-zinc-900/30">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="flex gap-6 h-[600px]">
      {/* Users List */}
      <div className="w-2/3 border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/30 flex flex-col">
        <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-800/50 flex justify-between items-center">
          <h3 className="font-semibold text-zinc-200 flex items-center space-x-2">
            <Users size={18} />
            <span>Platform Users</span>
          </h3>
          <span className="px-2 py-1 bg-zinc-800 text-zinc-400 rounded text-xs font-bold border border-zinc-700">
            {users?.length || 0} TOTAL
          </span>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-zinc-800/30 text-zinc-400 uppercase text-xs sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 font-medium">Username</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Effective Roles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {users?.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-zinc-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                users?.map((user) => (
                  <tr 
                    key={user.id} 
                    className={`hover:bg-zinc-800/50 transition-colors cursor-pointer ${selectedUser?.id === user.id ? 'bg-zinc-800/80' : ''}`}
                    onClick={() => setSelectedUser(user)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="text-zinc-200 font-medium">{user.username}</span>
                        <span className="text-xs text-zinc-500 font-mono">{user.email || 'no-email'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {user.enabled ? (
                        <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-xs">Active</span>
                      ) : (
                        <span className="px-2 py-1 bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 rounded text-xs">Disabled</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      <div className="flex gap-1 flex-wrap max-w-[200px]">
                        {user.realmRoles?.filter(r => !r.startsWith('default-roles')).map(role => (
                          <span key={role} className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 rounded border border-indigo-500/20 text-[10px] truncate">
                            {role}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Panel */}
      <div className="w-1/3 border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/30 flex flex-col">
        {selectedUser ? (
          <>
            <div className="p-4 border-b border-zinc-800 bg-zinc-800/30">
              <h3 className="font-semibold text-zinc-200 mb-1">{selectedUser.username}</h3>
              <p className="text-xs text-zinc-500 font-mono">{selectedUser.id}</p>
            </div>
            
            <div className="p-4 flex-1 space-y-6 overflow-y-auto">
              <div>
                <h4 className="text-xs uppercase text-zinc-500 font-semibold mb-2">Account Status</h4>
                <button
                  onClick={() => statusMutation.mutate({ userId: selectedUser.id, enabled: !selectedUser.enabled })}
                  disabled={statusMutation.isPending}
                  className={`w-full flex items-center justify-center space-x-2 py-2 px-4 rounded border transition-colors ${
                    selectedUser.enabled 
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20' 
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                  }`}
                >
                  {selectedUser.enabled ? (
                    <><UserX size={16} /><span>Disable Account</span></>
                  ) : (
                    <><UserCheck size={16} /><span>Enable Account</span></>
                  )}
                </button>
              </div>

              <div>
                <h4 className="text-xs uppercase text-zinc-500 font-semibold mb-2">Role Assignments</h4>
                <div className="space-y-2">
                  {selectedUser.realmRoles?.filter(r => !r.startsWith('default-roles')).map(role => (
                    <div key={role} className="flex items-center justify-between p-2 bg-zinc-950 border border-zinc-800 rounded">
                      <div className="flex items-center space-x-2">
                        <Shield size={14} className="text-indigo-400" />
                        <span className="text-sm text-zinc-300">{role}</span>
                      </div>
                      <Check size={14} className="text-emerald-500" />
                    </div>
                  ))}
                  {(!selectedUser.realmRoles || selectedUser.realmRoles.length === 0) && (
                    <p className="text-sm text-zinc-500 italic">No roles assigned</p>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-800">
                <h4 className="text-xs uppercase text-zinc-500 font-semibold mb-2">Assign New Role</h4>
                <div className="flex space-x-2">
                  <select 
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded p-2 text-sm text-zinc-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select a role...</option>
                    <option value="PLATFORM_ADMIN">PLATFORM_ADMIN</option>
                    <option value="AUDITOR">AUDITOR</option>
                    <option value="OPERATOR">OPERATOR</option>
                  </select>
                  <button
                    onClick={() => {
                      if (newRole) {
                        roleMutation.mutate({ userId: selectedUser.id, roleName: newRole });
                      }
                    }}
                    disabled={!newRole || roleMutation.isPending}
                    className="p-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded disabled:opacity-50 transition-colors"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 p-8 text-center">
            <Users size={48} className="mb-4 opacity-30" />
            <p>Select a user from the list to view and manage their roles and access permissions.</p>
          </div>
        )}
      </div>
    </div>
  );
};
