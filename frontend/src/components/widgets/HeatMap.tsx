import React from 'react';
import { Box, Typography } from '@mui/material';

interface HeatMapProps {
  title: string;
  data: { label: string; intensity: number }[]; // intensity 0 to 1
}

const HeatMap: React.FC<HeatMapProps> = ({ title, data }) => {
  return (
    <Box sx={{ p: 2, bgcolor: 'background.paper', borderRadius: 1, boxShadow: 1 }}>
      <Typography variant="h6" gutterBottom>{title}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}  >
        {data.map((item, idx) => (
          <Box
            key={idx}
            sx={{
              width: 40,
              height: 40,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: `rgba(25, 118, 210, ${Math.max(0.1, item.intensity)})`, // Primary color with varying opacity
              color: item.intensity > 0.5 ? 'white' : 'text.primary',
              borderRadius: 1,
              cursor: 'pointer'
            }}
            title={`${item.label}: ${(item.intensity * 100).toFixed(0)}%`}
          >
            <Typography variant="caption">{item.label}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
};

export default HeatMap;
