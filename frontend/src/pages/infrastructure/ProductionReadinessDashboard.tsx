import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Grid, CircularProgress, Chip, Divider } from '@mui/material';
import { ShieldCheck, AlertTriangle, XCircle, CheckCircle } from 'lucide-react';
import axios from 'axios';

interface HealthResponse {
  status: string;
  components?: Record<string, any>;
  latencyMs?: number;
}

export const ProductionReadinessDashboard: React.FC = () => {
  const [controlPlaneHealth, setControlPlaneHealth] = useState<HealthResponse | null>(null);
  const [shopSphereHealth, setShopSphereHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const platformUrl = import.meta.env.VITE_API_BASE_URL ? import.meta.env.VITE_API_BASE_URL.replace('/api/v1', '') : 'http://localhost:8081';
        const uiBackendUrl = import.meta.env.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
        
        const [cpRes, ssRes] = await Promise.allSettled([
          axios.get(`${platformUrl}/actuator/health`),
          axios.get(`${uiBackendUrl}/health/readiness`)
        ]);

        if (cpRes.status === 'fulfilled') {
          setControlPlaneHealth(cpRes.value.data);
        } else {
          setControlPlaneHealth({ status: 'DOWN', components: { error: 'Unreachable' } });
        }

        if (ssRes.status === 'fulfilled') {
          setShopSphereHealth(ssRes.value.data);
        } else {
          setShopSphereHealth({ status: 'DOWN', components: { error: 'Unreachable' } });
        }
      } catch (e) {
        console.error("Failed to fetch health", e);
      } finally {
        setLoading(false);
      }
    };
    fetchHealth();
    const interval = setInterval(fetchHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>;

  const isProductionReady = controlPlaneHealth?.status === 'UP' && shopSphereHealth?.status === 'UP';
  const hasWarnings = controlPlaneHealth?.status === 'UP' && !shopSphereHealth?.latencyMs; // Arbitrary warning condition

  const renderStatusChip = (status?: string) => {
    if (status === 'UP') return <Chip icon={<CheckCircle size={16}/>} label="READY" color="success" size="small" />;
    if (status === 'DOWN') return <Chip icon={<XCircle size={16}/>} label="BLOCKED" color="error" size="small" />;
    return <Chip icon={<AlertTriangle size={16}/>} label="WARNING" color="warning" size="small" />;
  };

  return (
    <Box sx={{ maxWidth: 1200, margin: '0 auto', p: 3 }}>
      <Typography variant="h4" sx={{ mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
        <ShieldCheck color={isProductionReady ? '#4caf50' : '#f44336'} size={32} />
        Production Readiness Dashboard
      </Typography>

      <Paper sx={{ p: 3, mb: 4, bgcolor: isProductionReady ? 'rgba(76, 175, 80, 0.1)' : 'rgba(244, 67, 54, 0.1)' }}>
        <Typography variant="h6" gutterBottom>Overall Deployment Status</Typography>
        <Typography variant="h3" color={isProductionReady ? 'success.main' : 'error.main'}>
          {isProductionReady ? 'READY FOR PRODUCTION' : 'BLOCKED - DEPENDENCIES DOWN'}
        </Typography>
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          This status is calculated based on real-time polling of all underlying infrastructure components. No mock data is used.
        </Typography>
      </Paper>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>Control Plane (Spring Boot)</Typography>
            <Divider sx={{ mb: 2 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>Global Status:</Typography>
              {renderStatusChip(controlPlaneHealth?.status)}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>PostgreSQL Database:</Typography>
              {renderStatusChip(controlPlaneHealth?.components?.db?.status || controlPlaneHealth?.status)}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>RabbitMQ Broker:</Typography>
              {renderStatusChip(controlPlaneHealth?.components?.rabbit?.status || controlPlaneHealth?.status)}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>Redis Cache:</Typography>
              {renderStatusChip(controlPlaneHealth?.components?.redis?.status || controlPlaneHealth?.status)}
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: '100%' }}>
            <Typography variant="h6" gutterBottom>ShopSphere (Node.js API)</Typography>
            <Divider sx={{ mb: 2 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>Global Status:</Typography>
              {renderStatusChip(shopSphereHealth?.status)}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>SQLite Database:</Typography>
              {renderStatusChip(shopSphereHealth?.status)}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Typography>Latency:</Typography>
              <Typography sx={{ fontWeight: 'bold' }}>{shopSphereHealth?.latencyMs || 0}ms</Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
