import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface ConnectionBadgeProps {
  state: 'CONNECTED' | 'CONNECTING' | 'OFFLINE';
  reconnectAttempts: number;
}

export const ConnectionBadge: React.FC<ConnectionBadgeProps> = ({ state, reconnectAttempts }) => {
  let icon = <Wifi size={16} />;
  let colorClass = 'text-emerald-500';
  let bgClass = 'bg-emerald-500/10';
  let borderClass = 'border-emerald-500/30';
  let text = 'Connected';
  let animate = '';

  if (state === 'CONNECTING' || reconnectAttempts > 0) {
    icon = <RefreshCw size={16} className="animate-spin" />;
    colorClass = 'text-amber-500';
    bgClass = 'bg-amber-500/10';
    borderClass = 'border-amber-500/30';
    text = `Reconnecting${reconnectAttempts > 0 ? ` (${reconnectAttempts})` : ''}`;
  } else if (state === 'OFFLINE') {
    icon = <WifiOff size={16} />;
    colorClass = 'text-rose-500';
    bgClass = 'bg-rose-500/10';
    borderClass = 'border-rose-500/30';
    text = 'Offline';
  } else {
    animate = 'pulse';
  }

  return (
    <div className={`flex items-center gap-2 px-2.5 py-1 rounded-full border ${bgClass} ${borderClass} ${colorClass} ${animate}`}>
      {icon}
      <span className="text-xs font-bold tracking-wide uppercase">{text}</span>
    </div>
  );
};
