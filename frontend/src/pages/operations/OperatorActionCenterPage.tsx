import React, { useState } from 'react';
import {
  Play, Pause, XCircle, RotateCcw, AlertTriangle, CheckCircle,
  Server, Shield, Activity, Share2, FileText
} from 'lucide-react';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '../../app/providers/AuthProvider';
import { ActionConfirmationDialog } from '../../components/operations/ActionConfirmationDialog';

import { pauseWorkflow, resumeWorkflow, cancelWorkflow, replayWorkflow } from '../../api/workflows';
import { cancelTask, retryTask, skipTask, replayTask } from '../../api/tasks';
import { drainWorker, activateWorker } from '../../api/workers';
import { acknowledgeIncident, resolveIncident, escalateIncident, getIncidents } from '../../api/observability';
import { useWorkflowExecutions } from '../../api/hooks/useWorkflows';
import { useTaskExecutions } from '../../api/hooks/useTasks';
import { useWorkers } from '../../api/hooks/useWorkers';
import { useAppStore } from '../../hooks/useAppStore';

type ActionCategory = 'workflows' | 'tasks' | 'workers' | 'incidents';

export function OperatorActionCenterPage() {
  const [activeCategory, setActiveCategory] = useState<ActionCategory>('workflows');

  const CATEGORIES = [
    { id: 'workflows', label: 'Workflows', icon: <Share2 size={16} /> },
    { id: 'tasks', label: 'Tasks', icon: <FileText size={16} /> },
    { id: 'workers', label: 'Workers', icon: <Server size={16} /> },
    { id: 'incidents', label: 'Incidents', icon: <AlertTriangle size={16} /> },
  ];

  return (
    <div className="flex flex-col h-full gap-6 text-slate-200">
      <div className="flex items-center gap-3">
        <Activity className="text-emerald-500" size={28} />
        <div>
          <h1 className="text-2xl font-bold">Operator Action Center</h1>
          <p className="text-sm text-slate-400">Live remediation controls for workflows, tasks, workers, and incidents</p>
        </div>
      </div>

      <div className="flex border-b border-slate-700 overflow-x-auto shrink-0">
        {CATEGORIES.map(c => (
          <button
            key={c.id}
            onClick={() => setActiveCategory(c.id as ActionCategory)}
            className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${
              activeCategory === c.id
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-300 hover:border-slate-600'
            }`}
          >
            {c.icon}
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        {activeCategory === 'workflows' && <WorkflowActionPanel />}
        {activeCategory === 'tasks' && <TaskActionPanel />}
        {activeCategory === 'workers' && <WorkerActionPanel />}
        {activeCategory === 'incidents' && <IncidentActionPanel />}

        <div className="mt-8 border-t border-slate-800 pt-6">
          <h3 className="text-lg font-semibold text-slate-300 mb-2">Recent Actions (Audit Log)</h3>
          <p className="text-sm text-slate-400 mb-4">
            Verify action audit trails via the central Governance & Audit log.
          </p>
          <a href="/security/governance" className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-lg text-sm transition-colors">
            <Shield size={16} className="text-slate-400" />
            Open Governance & Access Audit
          </a>
        </div>
      </div>
    </div>
  );
}

function WorkflowActionPanel() {
  const [targetId, setTargetId] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const { namespaceId } = useAppStore();
  const queryClient = useQueryClient();
  const { data: recent } = useWorkflowExecutions({ namespaceId, size: 15 });

  const handleSuccess = (actionName: string) => {
    queryClient.invalidateQueries({ queryKey: ['workflow-executions'] });
    setStatusMsg(`Action "${actionName}" applied to workflow ${targetId}.`);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold text-slate-100">Workflow Remediation</h2>
      {statusMsg && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded text-sm">{statusMsg}</div>}
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-5">
        {recent?.items && recent.items.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-400 mb-1">Quick-Select Recent Workflow Execution</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 text-sm"
            >
              <option value="">-- Choose an execution or enter ID below --</option>
              {recent.items.map((wf: any) => (
                <option key={wf.id} value={wf.id}>
                  {wf.id.substring(0, 8)} • {wf.status} {wf.businessReference ? `• ${wf.businessReference}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="block text-sm font-medium text-slate-400 mb-2">Target Execution ID</label>
        <input
          type="text"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Workflow execution UUID"
          className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 mb-6 font-mono text-sm"
        />

        <div className="grid grid-cols-2 gap-4">
          <ActionButton target={targetId} actionName="Pause Execution" mutationFn={() => pauseWorkflow(targetId)} onSuccess={() => handleSuccess('Pause')} icon={<Pause size={16} />} />
          <ActionButton target={targetId} actionName="Resume Execution" mutationFn={() => resumeWorkflow(targetId)} onSuccess={() => handleSuccess('Resume')} icon={<Play size={16} />} />
          <ActionButton target={targetId} actionName="Replay Execution" mutationFn={() => replayWorkflow(targetId)} onSuccess={() => handleSuccess('Replay')} icon={<RotateCcw size={16} />} />
          <ActionButton target={targetId} actionName="Cancel Execution" mutationFn={() => cancelWorkflow(targetId)} onSuccess={() => handleSuccess('Cancel')} icon={<XCircle size={16} />} isDestructive />
        </div>
      </div>
    </div>
  );
}

function TaskActionPanel() {
  const [targetId, setTargetId] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const { namespaceId } = useAppStore();
  const queryClient = useQueryClient();
  const { data: recent } = useTaskExecutions({ namespaceId, size: 15 });

  const handleSuccess = (actionName: string) => {
    queryClient.invalidateQueries({ queryKey: ['task-executions'] });
    setStatusMsg(`Action "${actionName}" applied to task ${targetId}.`);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold text-slate-100">Task Remediation</h2>
      {statusMsg && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded text-sm">{statusMsg}</div>}
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-5">
        {recent?.items && recent.items.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-400 mb-1">Quick-Select Recent Task Execution</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 text-sm"
            >
              <option value="">-- Choose a task execution or enter ID below --</option>
              {recent.items.map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.id.substring(0, 8)} • {t.taskVersion?.taskDefinition?.taskKey || 'task'} • {t.status}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="block text-sm font-medium text-slate-400 mb-2">Target Task Execution ID</label>
        <input
          type="text"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Task execution UUID"
          className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 mb-6 font-mono text-sm"
        />

        <div className="grid grid-cols-2 gap-4">
          <ActionButton target={targetId} actionName="Retry Task" mutationFn={() => retryTask(targetId)} onSuccess={() => handleSuccess('Retry')} icon={<RotateCcw size={16} />} />
          <ActionButton target={targetId} actionName="Skip Task" mutationFn={() => skipTask(targetId)} onSuccess={() => handleSuccess('Skip')} icon={<Play size={16} />} />
          <ActionButton target={targetId} actionName="Replay Task" mutationFn={() => replayTask(targetId)} onSuccess={() => handleSuccess('Replay')} icon={<RotateCcw size={16} />} />
          <ActionButton target={targetId} actionName="Cancel Task" mutationFn={() => cancelTask(targetId)} onSuccess={() => handleSuccess('Cancel')} icon={<XCircle size={16} />} isDestructive />
        </div>
      </div>
    </div>
  );
}

function WorkerActionPanel() {
  const [targetId, setTargetId] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { data: workers } = useWorkers({ size: 50 });

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold text-slate-100">Worker Fleet Controls</h2>
      {statusMsg && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded text-sm">{statusMsg}</div>}
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-5">
        {workers?.items && workers.items.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-400 mb-1">Select Registered Worker</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 text-sm"
            >
              <option value="">-- Choose a worker or enter ID below --</option>
              {workers.items.map((w: any) => (
                <option key={w.id} value={w.id}>
                  {w.instanceName} ({w.workerKey}) • {w.status}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="block text-sm font-medium text-slate-400 mb-2">Target Worker ID</label>
        <input
          type="text"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Worker UUID"
          className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 mb-6 font-mono text-sm"
        />

        <div className="grid grid-cols-2 gap-4">
          <ActionButton
            target={targetId}
            actionName="Drain Worker"
            mutationFn={() => drainWorker(targetId)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['workers'] });
              setStatusMsg(`Worker ${targetId} drained.`);
            }}
            icon={<Pause size={16} />}
            warning="Draining prevents new tasks while letting running tasks complete."
          />
          <ActionButton
            target={targetId}
            actionName="Activate Worker"
            mutationFn={() => activateWorker(targetId)}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['workers'] });
              setStatusMsg(`Worker ${targetId} activated.`);
            }}
            icon={<Play size={16} />}
          />
        </div>
      </div>
    </div>
  );
}

function IncidentActionPanel() {
  const [targetId, setTargetId] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const { operatorUsername } = useAuth();
  const queryClient = useQueryClient();
  const { data: incidents } = useQuery({ queryKey: ['action-incidents'], queryFn: getIncidents });

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold text-slate-100">Incident Control</h2>
      {statusMsg && <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3 rounded text-sm">{statusMsg}</div>}
      <div className="bg-slate-900 border border-slate-700 rounded-lg p-5">
        {incidents && incidents.length > 0 && (
          <div className="mb-4">
            <label className="block text-xs font-medium text-slate-400 mb-1">Select Active Incident</label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 text-sm"
            >
              <option value="">-- Choose an incident or enter ID below --</option>
              {incidents.map(inc => (
                <option key={inc.id} value={inc.id}>
                  {inc.id.substring(0, 8)} • {inc.title} • {inc.status}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="block text-sm font-medium text-slate-400 mb-2">Target Incident ID</label>
        <input
          type="text"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          placeholder="Incident UUID"
          className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-slate-200 mb-6 font-mono text-sm"
        />

        <div className="grid grid-cols-3 gap-4">
          <ActionButton
            target={targetId}
            actionName="Acknowledge"
            mutationFn={() => acknowledgeIncident(targetId, operatorUsername || 'operator')}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['incidents'] });
              setStatusMsg(`Incident ${targetId} acknowledged.`);
            }}
            icon={<CheckCircle size={16} />}
          />
          <ActionButton
            target={targetId}
            actionName="Resolve"
            mutationFn={() => resolveIncident(targetId, operatorUsername || 'operator', 'Resolved via Action Center')}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['incidents'] });
              setStatusMsg(`Incident ${targetId} resolved.`);
            }}
            icon={<ShieldCheckIcon size={16} />}
          />
          <ActionButton
            target={targetId}
            actionName="Escalate L2"
            mutationFn={() => escalateIncident(targetId, 2, 'L2_SUPPORT', 'Escalated from Action Center')}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['incidents'] });
              setStatusMsg(`Incident ${targetId} escalated.`);
            }}
            icon={<AlertTriangle size={16} />}
          />
        </div>
      </div>
    </div>
  );
}

interface ActionButtonProps {
  target: string;
  actionName: string;
  mutationFn: () => Promise<any>;
  onSuccess: () => void;
  icon: React.ReactNode;
  isDestructive?: boolean;
  warning?: string;
}

function ActionButton({ target, actionName, mutationFn, onSuccess, icon, isDestructive, warning }: ActionButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [errorStr, setErrorStr] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn,
    onSuccess: () => {
      setDialogOpen(false);
      onSuccess();
    },
    onError: (err: any) => {
      setErrorStr(err.message || 'Action failed.');
    },
  });

  return (
    <>
      <button
        disabled={!target}
        onClick={() => {
          setErrorStr(null);
          setDialogOpen(true);
        }}
        className={`flex items-center justify-center gap-2 p-3 rounded border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
          isDestructive
            ? 'border-red-900/50 bg-red-950/20 text-red-400 hover:bg-red-900/40'
            : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
        }`}
      >
        {icon}
        {actionName}
      </button>

      <ActionConfirmationDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onConfirm={() => mutation.mutate()}
        target="Platform Resource"
        targetId={target}
        action={actionName}
        isDestructive={isDestructive}
        warning={warning || (errorStr ? `Error: ${errorStr}` : undefined)}
        isExecuting={mutation.isPending}
      />
    </>
  );
}

function ShieldCheckIcon({ size }: { size: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
