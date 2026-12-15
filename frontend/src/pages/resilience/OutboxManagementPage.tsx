import React, { useState, useEffect } from 'react';
import { apiClient } from '../../api/client';

export function OutboxManagementPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const fetchMessages = async (pageNum = 0) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get(`/v1/outbox/failed?page=${pageNum}&size=20`);
      setMessages(response.data.content || []);
      setTotalPages(response.data.totalPages || 0);
      setPage(pageNum);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch outbox messages');
    } finally {
      setLoading(false);
    }
  };

  const replayMessage = async (id: string) => {
    try {
      await apiClient.post(`/v1/outbox/${id}/replay`);
      fetchMessages(page);
    } catch (err: any) {
      setError(err.message || 'Failed to replay message');
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Outbox Event Replay</h1>
          <p className="text-gray-400 text-sm mt-1">Manage and replay failed transactional outbox events</p>
        </div>
        <button 
          onClick={() => fetchMessages(page)}
          className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-900/50 border border-red-500 text-red-200 rounded-md">
          {error}
        </div>
      )}

      <div className="bg-gray-900 rounded-lg border border-gray-800 overflow-hidden">
        <table className="w-full text-left text-sm text-gray-300">
          <thead className="bg-gray-800/50 text-xs uppercase text-gray-400">
            <tr>
              <th className="px-4 py-3">Event Type</th>
              <th className="px-4 py-3">Aggregate ID</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Last Error</th>
              <th className="px-4 py-3">Created At</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">Loading...</td>
              </tr>
            ) : messages.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">No failed events found.</td>
              </tr>
            ) : (
              messages.map((msg, idx) => (
                <tr key={idx} className="border-b border-gray-800 hover:bg-gray-800/30">
                  <td className="px-4 py-3 font-mono text-xs">{msg.eventType}</td>
                  <td className="px-4 py-3 font-mono text-xs">{msg.aggregateId}</td>
                  <td className="px-4 py-3">{msg.attemptCount}</td>
                  <td className="px-4 py-3 text-red-400 text-xs max-w-xs truncate" title={msg.lastError}>{msg.lastError || 'None'}</td>
                  <td className="px-4 py-3 text-xs">{new Date(msg.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <button 
                      onClick={() => replayMessage(msg.id)}
                      className="px-3 py-1 bg-blue-600/20 text-blue-400 rounded hover:bg-blue-600/40 text-xs transition-colors"
                    >
                      Replay
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      
      {totalPages > 1 && (
        <div className="mt-4 flex justify-between items-center text-sm text-gray-400">
          <div>Page {page + 1} of {totalPages}</div>
          <div className="space-x-2">
            <button 
              disabled={page === 0}
              onClick={() => fetchMessages(page - 1)}
              className="px-3 py-1 bg-gray-800 rounded disabled:opacity-50"
            >
              Previous
            </button>
            <button 
              disabled={page >= totalPages - 1}
              onClick={() => fetchMessages(page + 1)}
              className="px-3 py-1 bg-gray-800 rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
