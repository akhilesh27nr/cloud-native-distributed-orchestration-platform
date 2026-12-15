import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface SeriesConfig {
  key: string;
  name: string;
  color: string;
}

interface Props {
  data: any[];
  series: SeriesConfig[];
  xAxisKey: string;
  title?: string;
  height?: number;
}

export const RealTimeLineChart: React.FC<Props> = ({ data, series, xAxisKey, title, height = 300 }) => {
  return (
    <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {title && (
        <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
          {title}
        </div>
      )}
      <div style={{ height, width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
            <XAxis 
              dataKey={xAxisKey} 
              stroke="var(--color-text-muted)" 
              fontSize={12} 
              tickMargin={10} 
            />
            <YAxis 
              stroke="var(--color-text-muted)" 
              fontSize={12} 
              tickMargin={10}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'var(--bg-secondary)', 
                borderColor: 'var(--border-subtle)',
                borderRadius: '8px'
              }}
              itemStyle={{ fontSize: '0.85rem' }}
              labelStyle={{ color: 'var(--color-text-secondary)', marginBottom: '8px' }}
            />
            <Legend wrapperStyle={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }} />
            
            {series.map((s) => (
              <Line 
                key={s.key}
                type="monotone" 
                dataKey={s.key} 
                name={s.name}
                stroke={s.color} 
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
                isAnimationActive={false} // Disable animation for real-time smoothness
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
