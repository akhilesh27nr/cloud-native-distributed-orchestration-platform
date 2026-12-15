import React from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { ShieldAlert } from 'lucide-react';

interface RequireRoleProps {
  roles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function RequireRole({ roles, children, fallback }: RequireRoleProps) {
  const { roles: userRoles } = useAuth();
  
  // Super Admin bypasses everything
  const hasAccess = userRoles.includes('SUPER_ADMIN') || 
                    roles.some(role => userRoles.includes(role));

  if (!hasAccess) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    // Default fallback is nothing (hidden), or we can show an unauthorized banner
    return null;
  }

  return <>{children}</>;
}

export function BlockUnauthorizedPage({ roles, children }: RequireRoleProps) {
  const { roles: userRoles } = useAuth();
  
  const hasAccess = userRoles.includes('SUPER_ADMIN') || 
                    roles.some(role => userRoles.includes(role));

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-400">
        <ShieldAlert size={64} className="text-rose-500/50" />
        <h2 className="text-2xl font-bold text-slate-200">Access Denied</h2>
        <p className="max-w-md text-center">
          You do not have the required permissions to view this page. 
          Required roles: {roles.map(r => `<${r}>`).join(', ')}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
