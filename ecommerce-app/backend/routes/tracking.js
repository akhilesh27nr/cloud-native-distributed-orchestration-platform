const express = require('express');
const { ApiError } = require('../middleware/errorHandler');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:8081';

function getOrchestratorConfig() {
  try {
    const configPath = path.join(__dirname, '..', 'orchestrator-config.json');
    delete require.cache[require.resolve(configPath)];
    return require(configPath);
  } catch (e) {
    console.warn('[Tracking] Could not load orchestrator-config.json');
    return {};
  }
}

module.exports = (db) => {
  const router = express.Router();

  router.get('/task/:taskId', async (req, res, next) => {
    const { taskId } = req.params;
    const config = getOrchestratorConfig();

    try {
      const resp = await axios.get(`${ORCHESTRATOR_URL}/api/v1/tasks/${taskId}`, {
        headers: { 'X-Tenant-ID': config.tenantId || '11111111-1111-1111-1111-111111111111', 'X-Correlation-ID': req.correlationId || (req.headers && req.headers['x-correlation-id']) }
      });
      
      res.json(resp.data);
    } catch (e) {
      console.error(`[Backend] Failed to fetch task status:`, e.message);
      next(new ApiError(500, 'INTERNAL_SERVER_ERROR', 'Failed to fetch task status from Orchestrator', 'INTERNAL_ERROR'))
    }
  });

  router.post('/event', async (req, res, next) => {
    const event = req.body;
    const config = getOrchestratorConfig();

    if (!config.trackingTaskId || !config.namespaceId) {
      console.warn('[Tracking] Missing orchestrator config, dropping analytics event.');
      return res.status(202).json({ status: 'dropped' });
    }

    try {
      // The Control Plane expects the input payload to be sent as a string under the "input" field
      const workflowInput = JSON.stringify(event);
      
      await axios.post(
        `${ORCHESTRATOR_URL}/api/v1/tasks/${config.trackingTaskId}/executions`,
        { input: workflowInput },
        {
          headers: { 'X-Tenant-ID': config.tenantId, 'X-Correlation-ID': req.correlationId || (req.headers && req.headers['x-correlation-id']) },
          timeout: 2000 // Short timeout for fire and forget
        }
      );
      res.status(202).json({ status: 'accepted' });
    } catch (e) {
      console.error(`[Tracking] Failed to dispatch analytics task:`, e.message);
      res.status(202).json({ status: 'dropped' });
    }
  });

  return router;
};
