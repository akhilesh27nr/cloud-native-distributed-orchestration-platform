import React, { useState, useEffect } from 'react';
import { apiClient } from '../../api/client';

export function DlqManagementPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/v1/dlq/messages?count=50');
      setMessages(response.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch DLQ messages');
    } finally {
      setLoading(false);
    }
  };

  const replayMessages = async () => {
    try {
      await apiClient.post('/v1/dlq/messages/replay?count=10');
      fetchMessages();
    } catch (err: any) {
      setError(err.message || 'Failed to replay messages');
    }
  };

  const discardMessages = async () => {
    try {
      await apiClient.delete('/v1/dlq/messages/discard?count=10');
      fetchMessages();
    } catch (err: any) {
      setError(err.message || 'Failed to discard messages');
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Dead-Letter Queue</h1>
          <p className="text-gray-400 text-sm mt-1">Manage and recover failed messages</p>
        </div>
        <div className="flex space-x-3">
          <button 
            onClick={fetchMessages}
            className="px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700"
          >
            Refresh
          </button>
          <button 
            onClick={replayMessages}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-500"
          >
            Replay (10)
          </button>
          <button 
            onClick={discardMessages}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-500"
          >
            Discard (10)
          </button>
        </div>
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
              <th className="px-4 py-3">Routing Key</th>
              <th className="px-4 py-3">Exchange</th>
              <th className="px-4 py-3">Payload Size</th>
              <th className="px-4 py-3">Reason</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-500">Loading...</td>
              </tr>
            ) : messages.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-500">No messages in DLQ</td>
              </tr>
            ) : (
              messages.map((msg, idx) => {
                const headers = msg.properties?.headers || {};
                const xDeath = headers['x-death']?.[0] || {};
                
                return (
                  <tr key={idx} className="border-b border-gray-800 hover:bg-gray-800/30">
                    <td className="px-4 py-3 font-mono text-xs">{msg.routing_key || 'N/A'}</td>
                    <td className="px-4 py-3">{msg.exchange || 'N/A'}</td>
                    <td className="px-4 py-3">{msg.payload_bytes} bytes</td>
                    <td className="px-4 py-3 text-red-400 text-xs">{xDeath.reason || 'Unknown'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
