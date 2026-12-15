import React from 'react';
import { Box, Typography, Stepper, Step, StepLabel, StepConnector, stepConnectorClasses, styled, Chip, CircularProgress } from '@mui/material';
import { StatusLight, type StatusColor } from '../ui/StatusLight';
import { safeFormatDistanceToNow } from '../../utils/formatters';

interface OrderCurrentStateProps {
  orderData: any;
  isLoading: boolean;
  isError: boolean;
}

const CustomConnector = styled(StepConnector)(({ theme }) => ({
  [`&.${stepConnectorClasses.alternativeLabel}`]: {
    top: 10,
    left: 'calc(-50% + 16px)',
    right: 'calc(50% + 16px)',
  },
  [`&.${stepConnectorClasses.active}`]: {
    [`& .${stepConnectorClasses.line}`]: {
      borderColor: 'var(--primary-color)',
    },
  },
  [`&.${stepConnectorClasses.completed}`]: {
    [`& .${stepConnectorClasses.line}`]: {
      borderColor: 'var(--primary-color)',
    },
  },
  [`& .${stepConnectorClasses.line}`]: {
    borderColor: 'var(--border-color)',
    borderTopWidth: 3,
    borderRadius: 1,
  },
}));

export function OrderCurrentState({ orderData, isLoading, isError }: OrderCurrentStateProps) {
  if (isLoading) return <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box>;
  if (isError || !orderData) return <Box sx={{ p: 3, color: 'error.main' }}>Failed to load current state</Box>;

  // Authoritative semantic states from the backend contract
  const steps = [
    { label: 'Created', statuses: ['ORDER_CREATED'] },
    { label: 'Processing', statuses: ['VALIDATING', 'PAYMENT_PENDING', 'PAYMENT_PROCESSING', 'PAYMENT_COMPLETED', 'INVENTORY_RESERVING', 'PICKING', 'PACKING', 'PENDING_APPROVAL', 'PROCESSING', 'PAID'] },
    { label: 'Completed', statuses: ['DELIVERED', 'COMPLETED', 'CANCELLED', 'FAILED'] }
  ];

  let activeStep = 0;
  let isFailed = false;

  const currentStatus = orderData.orderStatus;
  if (steps[2].statuses.includes(currentStatus)) {
    activeStep = 3;
    if (currentStatus === 'FAILED' || currentStatus === 'CANCELLED') {
      isFailed = true;
    }
  } else if (steps[1].statuses.includes(currentStatus)) {
    activeStep = 1;
  }

  const getStatusColor = (status: string): StatusColor => {
    switch (status) {
      case 'DONE':
      case 'SUCCEEDED':
      case 'DELIVERED':
      case 'COMPLETED': return 'green';
      case 'FAILED':
      case 'CANCELLED': return 'red';
      case 'PENDING':
      case 'ORDER_CREATED': return 'amber';
      default: return 'blue';
    }
  };

  const getChipColor = (status: string): any => {
    const c = getStatusColor(status);
    if (c === 'blue') return 'primary';
    if (c === 'amber') return 'warning';
    if (c === 'green') return 'success';
    if (c === 'red') return 'error';
    return 'default';
  };

  return (
    <Box sx={{ bgcolor: 'background.paper', p: 3, borderRadius: 1, border: '1px solid var(--border-color)' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 4 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Current State</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip 
              label={currentStatus} 
              color={getChipColor(currentStatus)} 
              sx={{ fontWeight: 600, borderRadius: 1 }} 
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <StatusLight status={getStatusColor(currentStatus)} pulse={activeStep === 1} />
              <Typography variant="body2" color="text.secondary">
                {activeStep === 3 ? 'Finalized' : 'Active'}
              </Typography>
            </Box>
          </Box>
        </Box>
        
        <Box sx={{ textAlign: 'right' }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Last Updated</Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {orderData.updatedAt ? new Date(orderData.updatedAt).toLocaleString() : 'N/A'}
          </Typography>
          {orderData.updatedAt && (
            <Typography variant="caption" color="text.secondary">
              ({safeFormatDistanceToNow(orderData.updatedAt, 'Unknown time')})
            </Typography>
          )}
        </Box>
      </Box>

      {/* Semantic Progress */}
      <Box sx={{ width: '100%', mt: 2 }}>
        <Stepper activeStep={activeStep} alternativeLabel connector={<CustomConnector />}>
          {steps.map((step, index) => {
            const isErrorStep = isFailed && index === 2;
            return (
              <Step key={step.label}>
                <StepLabel
                  error={isErrorStep}
                  slotProps={{
                    stepIcon: {
                      sx: {
                        color: isErrorStep ? 'error.main' : (activeStep > index ? 'var(--primary-color)' : 'var(--text-disabled)'),
                        '&.Mui-active': { color: 'var(--primary-color)' }
                      }
                    }
                  }}
                >
                  <Typography variant="body2" sx={{ fontWeight: activeStep === index ? 600 : 400 }}>
                    {isErrorStep ? currentStatus : step.label}
                  </Typography>
                </StepLabel>
              </Step>
            );
          })}
        </Stepper>
      </Box>
    </Box>
  );
}
