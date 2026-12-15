const express = require('express');
const axios = require('axios');
const http = require('http');
const https = require('https');
const { addConnection } = require('../utils/sseTracker');

module.exports = function(ORCHESTRATOR_URL, PLATFORM_TENANT_ID) {
  const router = express.Router();

  // Proxy GET /api/v1/notifications
  router.get('/', async (req, res) => {
    try {
      const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/notifications`, {
        params: req.query,
        headers: { 
          'X-Tenant-ID': PLATFORM_TENANT_ID,
          'X-User-ID': req.headers['x-session-id'] || 'system'
        },
        timeout: 5000,
      });
      res.json(resp.data);
    } catch (e) {
      res.status(e.response ? e.response.status : 502).json({ error: 'Failed to fetch notifications.' });
    }
  });

  // Proxy GET /api/v1/notifications/preferences
  router.get('/preferences', async (req, res) => {
    try {
      const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/notifications/preferences`, {
        headers: { 
          'X-Tenant-ID': PLATFORM_TENANT_ID,
          'X-User-ID': req.headers['x-session-id'] || 'system'
        },
        timeout: 5000,
      });
      res.json(resp.data);
    } catch (e) {
      res.status(e.response ? e.response.status : 502).json({ error: 'Failed to fetch preferences.' });
    }
  });

  // Proxy PUT /api/v1/notifications/preferences
  router.put('/preferences', async (req, res) => {
    try {
      const resp = await axios.put(`${ORCHESTRATOR_URL}/api/v1/notifications/preferences`, req.body, {
        headers: { 
          'X-Tenant-ID': PLATFORM_TENANT_ID,
          'X-User-ID': req.headers['x-session-id'] || 'system'
        },
        timeout: 5000,
      });
      res.json(resp.data);
    } catch (e) {
      res.status(e.response ? e.response.status : 502).json({ error: 'Failed to update preferences.' });
    }
  });

  // Proxy PATCH /api/v1/notifications/:id/read
  router.patch('/:id/read', async (req, res) => {
    try {
      const resp = await axios.patch(`${ORCHESTRATOR_URL}/api/v1/notifications/${req.params.id}/read`, null, {
        headers: { 
          'X-Tenant-ID': PLATFORM_TENANT_ID,
          'X-User-ID': req.headers['x-session-id'] || 'system'
        },
        timeout: 5000,
      });
      res.json(resp.data);
    } catch (e) {
      res.status(e.response ? e.response.status : 502).json({ error: 'Failed to mark as read.' });
    }
  });
  
  // Proxy POST /api/v1/notifications/read-all
  router.post('/read-all', async (req, res) => {
    try {
      const resp = await axios.post(`${ORCHESTRATOR_URL}/api/v1/notifications/read-all`, null, {
        headers: { 
          'X-Tenant-ID': PLATFORM_TENANT_ID,
          'X-User-ID': req.headers['x-session-id'] || 'system'
        },
        timeout: 5000,
      });
      res.json(resp.data);
    } catch (e) {
      res.status(e.response ? e.response.status : 502).json({ error: 'Failed to mark all as read.' });
    }
  });

  // Proxy SSE Stream
  router.get('/stream', (req, res) => {
    const sessionId = req.headers['x-session-id'] || req.query.sessionId || 'system';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const upstreamPath = `/api/v1/notifications/stream`;
    const urlObj = new URL(ORCHESTRATOR_URL);
    const isHttps = urlObj.protocol === 'https:';
    const transport = isHttps ? https : http;
    const upstreamPort = urlObj.port || (isHttps ? 443 : 80);

    const options = {
      hostname: urlObj.hostname,
      port: upstreamPort,
      path: upstreamPath,
      method: 'GET',
      headers: {
        'X-Tenant-ID': PLATFORM_TENANT_ID,
        'X-User-ID': sessionId,
        'Accept': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    };

    let clientClosed = false;

    const upstreamReq = transport.request(options, (upstreamRes) => {
      upstreamRes.on('data', chunk => {
        if (!res.writableEnded) res.write(chunk);
      });
      upstreamRes.on('end', () => {
        if (!res.writableEnded) res.end();
      });
      upstreamRes.on('error', err => {
        if (clientClosed || res.destroyed || res.writableEnded || err.message === 'aborted') return;
        console.error(`[SSE Proxy] Upstream error for notifications:`, err.message);
        if (!res.writableEnded) {
          res.write(`event: error\ndata: ${JSON.stringify({ message: 'Upstream SSE disconnected' })}\n\n`);
          res.end();
        }
      });
    });

    addConnection(sessionId, res, upstreamReq);

    upstreamReq.on('error', err => {
      if (clientClosed) return;
      console.error(`[SSE Proxy] Cannot connect to orchestrator for notifications:`, err.message);
      if (!res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: 'Orchestrator SSE unavailable.' })}\n\n`);
        res.end();
      }
    });

    res.on('close', () => {
      clientClosed = true;
      console.log(`[SSE Proxy] Client disconnected for notifications.`);
      upstreamReq.destroy();
    });

    upstreamReq.end();
  });

  return router;
};
