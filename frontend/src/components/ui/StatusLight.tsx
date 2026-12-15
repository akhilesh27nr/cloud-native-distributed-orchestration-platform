import React from 'react';

export type StatusColor =
  | 'green'
  | 'red'
  | 'amber'
  | 'blue'
  | 'purple'
  | 'success'
  | 'error'
  | 'warning'
  | 'active'
  | 'idle'
  | 'offline'
  | 'default';

interface Props {
  status: StatusColor;
  pulse?: boolean;
  className?: string;
}

export const StatusLight: React.FC<Props> = ({ status, pulse, className = '' }) => {
  return (
    <span 
      className={`status-indicator status-${status} ${pulse ? 'pulse' : ''} ${className}`}
      title={status}
    />
  );
};
