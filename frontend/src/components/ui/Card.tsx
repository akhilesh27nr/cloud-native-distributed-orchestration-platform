import React, { type ReactNode } from 'react';

interface CardProps {
  title?: string;
  className?: string;
  children: ReactNode;
}

export function Card({ title, className = '', children }: CardProps) {
  return (
    <div className={`bg-slate-900 border border-slate-700 rounded-lg p-4 shadow-sm ${className}`}>
      {title && <h3 className="text-lg font-semibold text-white mb-4">{title}</h3>}
      {children}
    </div>
  );
}
