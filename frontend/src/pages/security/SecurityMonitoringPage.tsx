import React, { useState } from 'react';
import { Shield, Key, Users } from 'lucide-react';
import { RequireRole } from '../../components/auth/RequireRole';
import { SessionManagementPanel } from '../../components/security/SessionManagementPanel';
import { RoleManagementPanel } from '../../components/security/RoleManagementPanel';

export function SecurityMonitoringPage() {
  const [activeTab, setActiveTab] = useState<'sessions' | 'roles'>('sessions');

  return (
    <RequireRole roles={['PLATFORM_ADMIN', 'SECURITY_ADMIN']}>
      <div className="flex flex-col h-full gap-6 text-zinc-200">
        <div className="flex items-center gap-3">
          <Key className="text-amber-500" size={28} />
          <h1 className="text-2xl font-bold text-zinc-100">Access Control & Security</h1>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800">
          {(['sessions', 'roles'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-3 font-medium text-sm transition-colors border-b-2 flex items-center space-x-2 ${
                activeTab === tab 
                  ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5' 
                  : 'border-transparent text-zinc-400 hover:text-zinc-300 hover:bg-zinc-800/30'
              }`}
            >
              {tab === 'sessions' ? <Shield size={16} /> : <Users size={16} />}
              <span>{tab === 'sessions' ? 'Active Sessions' : 'Role Management'}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-[500px]">
          {activeTab === 'sessions' && <SessionManagementPanel />}
          {activeTab === 'roles' && <RoleManagementPanel />}
        </div>
      </div>
    </RequireRole>
  );
}
