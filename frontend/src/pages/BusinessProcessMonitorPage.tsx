import React, { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { getBpmFunnel } from '../api/intelligence';
import type { BpmFunnel } from '../api/intelligence';
import KpiCard from '../components/widgets/KpiCard';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import PaymentIcon from '@mui/icons-material/Payment';
import InventoryIcon from '@mui/icons-material/Inventory';
import ShowChartIcon from '@mui/icons-material/ShowChart';

const BusinessProcessMonitorPage: React.FC = () => {
  const [funnel, setFunnel] = useState<BpmFunnel | null>(null);

  useEffect(() => {
    getBpmFunnel().then((res: any) => setFunnel(res.data)).catch(console.error);
  }, []);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>Business Process Monitoring (BPM)</Typography>
      
      {funnel && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="Orders Created" 
              value={funnel.ordersCreated} 
              icon={<ShoppingCartIcon />} 
              color="primary.main" 
            />
          </Box>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="Payments Success" 
              value={funnel.paymentsSuccess} 
              icon={<PaymentIcon />} 
              color="success.main" 
            />
          </Box>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="Orders Packaged" 
              value={funnel.packaged} 
              icon={<InventoryIcon />} 
              color="info.main" 
            />
          </Box>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="Deliveries Shipped" 
              value={funnel.shipped} 
              icon={<LocalShippingIcon />} 
              color="secondary.main" 
            />
          </Box>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="End-to-End Conversion" 
              value={`${funnel.endToEndConversionPercent}%`} 
              icon={<ShowChartIcon />} 
              color="success.dark" 
            />
          </Box>
          <Box sx={{ p: 1, minWidth: 200, flex: '1 1 30%' }}>
            <KpiCard 
              title="Avg Processing Time" 
              value={`${funnel.avgProcessingTimeMinutes} min`} 
              color="warning.main" 
            />
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default BusinessProcessMonitorPage;
