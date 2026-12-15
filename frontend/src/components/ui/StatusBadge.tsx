import React from 'react';
import { 
  PlayCircle, CheckCircle2, XCircle, Clock, 
  XOctagon, Activity, Coffee, WifiOff 
} from 'lucide-react';

export type StatusType = 
  | 'RUNNING' 
  | 'COMPLETED' 
  | 'FAILED' 
  | 'PENDING' 
  | 'CANCELLED' 
  | 'ACTIVE' 
  | 'IDLE' 
  | 'OFFLINE';

interface StatusBadgeProps {
  status: StatusType | string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const normalized = (status || 'UNKNOWN').toUpperCase();

  let icon = <Activity size={14} />;
  let colorClass = 'text-slate-400 bg-slate-400/10 border-slate-400/30';
  let animation = '';

  switch (normalized) {
    case 'RUNNING':
      icon = <PlayCircle size={14} />;
      colorClass = 'text-blue-500 bg-blue-500/10 border-blue-500/30';
      animation = 'animate-pulse';
      break;
    case 'COMPLETED':
      icon = <CheckCircle2 size={14} />;
      colorClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30';
      break;
    case 'FAILED':
      icon = <XCircle size={14} />;
      colorClass = 'text-rose-500 bg-rose-500/10 border-rose-500/30';
      break;
    case 'PENDING':
      icon = <Clock size={14} />;
      colorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/30';
      break;
    case 'CANCELLED':
      icon = <XOctagon size={14} />;
      colorClass = 'text-slate-500 bg-slate-500/10 border-slate-500/30';
      break;
    case 'ACTIVE':
      icon = <Activity size={14} />;
      colorClass = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30';
      break;
    case 'IDLE':
      icon = <Coffee size={14} />;
      colorClass = 'text-slate-400 bg-slate-400/10 border-slate-400/30';
      break;
    case 'OFFLINE':
      icon = <WifiOff size={14} />;
      colorClass = 'text-rose-500 bg-rose-500/10 border-rose-500/30';
      break;
    default:
      icon = <Activity size={14} />;
      colorClass = 'text-slate-400 bg-slate-400/10 border-slate-400/30';
      break;
  }

  return (
    <span 
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-bold tracking-wide uppercase ${colorClass} ${className}`}
      role="status"
      aria-label={`Status: ${normalized}`}
    >
      <span className={animation}>{icon}</span>
      {normalized}
    </span>
  );
};
