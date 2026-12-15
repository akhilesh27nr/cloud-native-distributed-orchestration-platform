import React from 'react';
import { AlertTriangle, Info, CheckCircle, XCircle } from 'lucide-react';

export interface ActionConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  target: string;
  targetId: string;
  action: string;
  isDestructive?: boolean;
  expectedState?: string;
  warning?: string;
  isExecuting?: boolean;
}

export function ActionConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  target,
  targetId,
  action,
  isDestructive = false,
  expectedState,
  warning,
  isExecuting = false
}: ActionConfirmationProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        <div className={`p-4 border-b flex items-center gap-3 ${isDestructive ? 'bg-red-950/30 border-red-900/50 text-red-400' : 'bg-slate-800 border-slate-700 text-slate-200'}`}>
          {isDestructive ? <AlertTriangle size={20} /> : <Info size={20} />}
          <h2 className="font-semibold">Confirm Action: {action}</h2>
        </div>
        
        <div className="p-6 space-y-4">
          <div className="bg-slate-800 rounded-lg p-4 grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-slate-500 block mb-1">Target Entity</span>
              <span className="font-medium text-slate-200">{target}</span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Target ID</span>
              <span className="font-mono text-slate-300 truncate block" title={targetId}>{targetId}</span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Requested Action</span>
              <span className="font-medium text-slate-200">{action}</span>
            </div>
            {expectedState && (
              <div>
                <span className="text-slate-500 block mb-1">Expected Resulting State</span>
                <span className="font-medium text-indigo-400">{expectedState}</span>
              </div>
            )}
          </div>
          
          {warning && (
            <div className="flex gap-3 items-start bg-amber-950/30 border border-amber-900/50 rounded-lg p-4 text-amber-200 text-sm">
              <AlertTriangle className="shrink-0 mt-0.5" size={16} />
              <p>{warning}</p>
            </div>
          )}
          
          {isDestructive && (
            <p className="text-sm text-red-400 font-medium px-1">
              This is a destructive action and cannot be undone. Please ensure you have the necessary authorization.
            </p>
          )}
        </div>
        
        <div className="p-4 border-t border-slate-700 bg-slate-800 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isExecuting}
            className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-transparent hover:bg-slate-700 border border-slate-600 rounded-lg transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isExecuting}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 ${
              isDestructive 
                ? 'bg-red-600 hover:bg-red-500 text-white' 
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
          >
            {isExecuting ? (
              <span className="animate-pulse">Executing...</span>
            ) : (
              <>
                <CheckCircle size={16} />
                Confirm {action}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
