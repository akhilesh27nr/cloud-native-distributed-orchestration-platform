import React from 'react';
import { Info, AlertTriangle, AlertCircle, ShieldAlert } from 'lucide-react';

export type SeverityType = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';

interface SeverityBadgeProps {
  severity: SeverityType | string;
  className?: string;
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, className = '' }) => {
  const normalized = (severity || 'INFO').toUpperCase();

  let icon = <Info size={14} />;
  let colorClass = 'text-blue-500 bg-blue-500/10 border-blue-500/30';
  let animation = '';

  switch (normalized) {
    case 'INFO':
      icon = <Info size={14} />;
      colorClass = 'text-blue-500 bg-blue-500/10 border-blue-500/30';
      break;
    case 'WARNING':
      icon = <AlertTriangle size={14} />;
      colorClass = 'text-amber-500 bg-amber-500/10 border-amber-500/30';
      break;
    case 'ERROR':
      icon = <AlertCircle size={14} />;
      colorClass = 'text-rose-500 bg-rose-500/10 border-rose-500/30';
      break;
    case 'CRITICAL':
      icon = <ShieldAlert size={14} />;
      colorClass = 'text-red-500 bg-red-500/10 border-red-500/30 font-bold';
      animation = 'animate-pulse';
      break;
    default:
      icon = <Info size={14} />;
      colorClass = 'text-slate-400 bg-slate-400/10 border-slate-400/30';
      break;
  }

  return (
    <span 
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-semibold tracking-wide uppercase ${colorClass} ${className}`}
      role="status"
      aria-label={`Severity: ${normalized}`}
    >
      <span className={animation}>{icon}</span>
      {normalized}
    </span>
  );
};
