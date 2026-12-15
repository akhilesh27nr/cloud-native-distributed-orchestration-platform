import React, { useState } from 'react';
import { Box, Typography, Card, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button, Alert, CircularProgress, Chip, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, Switch, FormControlLabel } from '@mui/material';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useSchedules, useCreateSchedule, useToggleSchedule, useDeleteSchedule } from '../../api/hooks/useSchedules';
import { useAppStore } from '../../hooks/useAppStore';
import { Calendar, Play, Pause, Trash2, Plus } from 'lucide-react';
import { ValidatedTextField } from '../../components/form/ValidatedTextField';
import { SubmitButton } from '../../components/form/SubmitButton';
import { RefreshButton } from '../../components/ui/RefreshButton';
import { formatDateTime } from '../../utils/formatters';
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

const scheduleSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  workflowDefinitionId: z.string().min(1, 'Workflow ID is required'),
  cronExpression: z.string().min(5, 'Valid cron expression required'),
  enabled: z.boolean(),
});

type ScheduleFormData = z.infer<typeof scheduleSchema>;

export function SchedulesPage() {
  const { namespaceId } = useAppStore();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);

  const { data, isLoading, isError, error, refetch, isRefetching } = useSchedules({ namespaceId });
  const createMutation = useCreateSchedule();
  const toggleMutation = useToggleSchedule();
  const deleteMutation = useDeleteSchedule();

  const methods = useForm<ScheduleFormData>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: { name: '', cronExpression: '', workflowDefinitionId: '', enabled: true },
  });

  const { isDirty } = methods.formState;
  useUnsavedChanges(isDirty && isDialogOpen);

  const onSubmit = (formData: ScheduleFormData) => {
    createMutation.mutate({ ...formData, namespaceId: namespaceId! }, {
      onSuccess: () => {
        setIsDialogOpen(false);
        methods.reset();
      }
    });
  };

  const handleClose = () => {
    if (isDirty) {
      setShowDiscardDialog(true);
    } else {
      setIsDialogOpen(false);
      methods.reset();
    }
  };

  const confirmDiscard = () => {
    setShowDiscardDialog(false);
    setIsDialogOpen(false);
    methods.reset();
  };

  if (!namespaceId) return <Alert severity="warning">No namespace selected.</Alert>;
  if (isLoading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>;
  if (isError) return <Alert severity="error">Failed to load schedules: {(error as any)?.message}</Alert>;

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Calendar size={28} color="var(--accent-primary)" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Workflow Schedules</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <RefreshButton isRefetching={isRefetching} onRefresh={() => refetch()} />
          <Button startIcon={<Plus size={16} />} variant="contained" onClick={() => setIsDialogOpen(true)}>
            Create Schedule
          </Button>
        </Box>
      </Box>

      <Card className="glass-panel" sx={{ flexGrow: 1, overflow: 'hidden' }}>
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'rgba(255, 255, 255, 0.02)' }}>
                <TableCell>Name</TableCell>
                <TableCell>Workflow</TableCell>
                <TableCell>Cron Expression</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Next Run</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.items?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary' }}>No schedules found.</TableCell>
                </TableRow>
              )}
              {data?.items?.map((schedule: any) => (
                <TableRow key={schedule.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{schedule.name}</TableCell>
                  <TableCell>{schedule.workflowDefinitionId}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{schedule.cronExpression}</TableCell>
                  <TableCell>
                    <Chip 
                      label={schedule.enabled ? 'ACTIVE' : 'PAUSED'} 
                      size="small" 
                      color={schedule.enabled ? 'success' : 'warning'} 
                      variant="outlined" 
                    />
                  </TableCell>
                  <TableCell>{formatDateTime(schedule.nextRunAt)}</TableCell>
                  <TableCell align="right">
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button 
                        size="small" 
                        variant="outlined" 
                        color={schedule.enabled ? "warning" : "success"}
                        startIcon={schedule.enabled ? <Pause size={14} /> : <Play size={14} />}
                        onClick={() => toggleMutation.mutate({ id: schedule.id, enabled: !schedule.enabled })}
                        disabled={toggleMutation.isPending}
                      >
                        {schedule.enabled ? 'Pause' : 'Resume'}
                      </Button>
                      <IconButton size="small" color="error" onClick={() => deleteMutation.mutate(schedule.id)} disabled={deleteMutation.isPending}>
                        <Trash2 size={16} />
                      </IconButton>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Dialog open={isDialogOpen} onClose={handleClose} classes={{ paper: 'glass-panel' }}>
        <DialogTitle>Create New Schedule</DialogTitle>
        <FormProvider {...methods}>
          <form onSubmit={methods.handleSubmit(onSubmit)}>
            <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, minWidth: 400 }}>
              <ValidatedTextField label="Schedule Name" name="name" fullWidth />
              <ValidatedTextField label="Workflow Definition ID" name="workflowDefinitionId" fullWidth />
              <ValidatedTextField label="Cron Expression" name="cronExpression" fullWidth placeholder="0 * * * *" />
              <Controller
                name="enabled"
                control={methods.control}
                render={({ field: { value, onChange } }) => (
                  <FormControlLabel 
                    control={<Switch checked={value} onChange={onChange} />} 
                    label="Enable immediately" 
                  />
                )}
              />
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={handleClose} color="inherit">Cancel</Button>
              <SubmitButton isPending={createMutation.isPending} variant="contained">
                Create
              </SubmitButton>
            </DialogActions>
          </form>
        </FormProvider>
      </Dialog>
      <ConfirmDialog
        open={showDiscardDialog}
        title="Discard Changes?"
        content="You have unsaved changes. Are you sure you want to discard them?"
        confirmText="Discard"
        cancelText="Keep Editing"
        destructive={true}
        onConfirm={confirmDiscard}
        onCancel={() => setShowDiscardDialog(false)}
      />
    </Box>
  );
}
