import React from 'react';
import { StatusLight, type StatusColor } from './StatusLight';

interface Props {
  title: string;
  value: string | number;
  trend?: string;
  trendUp?: boolean;
  sparklineData?: number[];
  status?: StatusColor;
}

export const KPICard: React.FC<Props> = ({ 
  title, value, trend, trendUp, sparklineData, status 
}) => {
  return (
    <div className="glass-panel kpi-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '180px' }}>
      <div className="flex-row justify-between items-center">
        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {title}
        </div>
        {status && <StatusLight status={status} />}
      </div>
      
      <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'var(--color-text-primary)' }}>
        {value}
      </div>
      
      {(trend || sparklineData) && (
        <div className="flex-row justify-between items-center" style={{ marginTop: 'auto', paddingTop: '8px' }}>
          {trend && (
            <div style={{ fontSize: '0.8rem', color: trendUp ? 'var(--status-green)' : 'var(--status-amber)' }}>
              {trendUp ? '▲' : '▼'} {trend}
            </div>
          )}
          {sparklineData && sparklineData.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-end', height: '20px', gap: '2px' }}>
              {sparklineData.map((val, i) => {
                const max = Math.max(...sparklineData);
                const height = max === 0 ? 0 : (val / max) * 100;
                return (
                  <div key={i} style={{
                    width: '4px',
                    height: `${height}%`,
                    minHeight: '2px',
                    background: trendUp ? 'var(--status-green)' : 'var(--accent-primary)',
                    borderRadius: '1px'
                  }} />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
