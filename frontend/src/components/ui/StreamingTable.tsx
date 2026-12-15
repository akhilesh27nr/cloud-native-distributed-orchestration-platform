import React, { useRef, useEffect, useState } from 'react';

export interface Column<T> {
  header: string;
  accessor: (row: T) => React.ReactNode;
  width?: string;
}

interface Props<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  autoScroll?: boolean;
  onRowClick?: (item: T) => void;
  maxHeight?: string;
}

export function StreamingTable<T>({ 
  data, columns, keyExtractor, autoScroll = true, onRowClick, maxHeight = '400px'
}: Props<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (autoScroll && !isPaused && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [data, autoScroll, isPaused]);

  return (
    <div 
      className="glass-panel" 
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div style={{ padding: '0 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex' }}>
        {columns.map((col, i) => (
          <div key={i} style={{ 
            flex: col.width ? `0 0 ${col.width}` : '1', 
            padding: '12px 8px', 
            fontSize: '0.75rem', 
            color: 'var(--color-text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            {col.header}
          </div>
        ))}
      </div>
      <div 
        ref={containerRef}
        style={{ flex: 1, overflowY: 'auto', maxHeight }}
      >
        {data.map((row) => (
          <div 
            key={keyExtractor(row)}
            onClick={() => onRowClick?.(row)}
            style={{ 
              display: 'flex', 
              borderBottom: '1px solid rgba(255,255,255,0.02)',
              cursor: onRowClick ? 'pointer' : 'default',
            }}
            className="table-row-hover"
          >
            {columns.map((col, i) => (
              <div key={i} style={{ 
                flex: col.width ? `0 0 ${col.width}` : '1', 
                padding: '12px 8px',
                fontSize: '0.85rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}>
                {col.accessor(row)}
              </div>
            ))}
          </div>
        ))}
        {data.length === 0 && (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
            No data available
          </div>
        )}
      </div>
      <style>{`
        .table-row-hover:hover {
          background-color: rgba(255,255,255,0.03);
        }
      `}</style>
    </div>
  );
}
