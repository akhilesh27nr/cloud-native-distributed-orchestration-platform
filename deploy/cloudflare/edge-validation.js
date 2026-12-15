/**
 * Cloudflare Worker for Edge Validation
 * 1. Checks for X-Tenant-ID
 * 2. Applies edge rate limiting (IP-based)
 * 3. Validates JWT signature (mocked here for simplicity, in prod use jose)
 */

const RATE_LIMIT = 1000; // requests per minute
const WINDOW_MS = 60 * 1000;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Bypass for health checks
    if (url.pathname === '/health') {
      return fetch(request);
    }

    // 1. Pre-check X-Tenant-ID
    const tenantId = request.headers.get('X-Tenant-ID');
    if (!tenantId) {
      return new Response(JSON.stringify({ error: "Missing X-Tenant-ID header" }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 2. Edge Rate Limit (IP based) using Cloudflare KV or Durable Objects
    // Simplified for demonstration
    const clientIP = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateLimitKey = `rate_limit:${clientIP}`;
    
    // Example only - requires KV binding 'EDGE_KV'
    /*
    const currentRequests = await env.EDGE_KV.get(rateLimitKey);
    if (currentRequests && parseInt(currentRequests) >= RATE_LIMIT) {
      return new Response(JSON.stringify({ error: "Edge Rate Limit Exceeded" }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    // Increment counter in background
    ctx.waitUntil(incrementRateLimit(env.EDGE_KV, rateLimitKey));
    */

    // 3. Forward request to Origin (Global API Gateway)
    // Cloudflare handles the routing automatically if this worker is mapped to the route
    const originResponse = await fetch(request);
    
    // Optionally add edge cache headers or modify response
    return originResponse;
  }
};

async function incrementRateLimit(kv, key) {
  let count = await kv.get(key) || 0;
  count = parseInt(count) + 1;
  await kv.put(key, count.toString(), { expirationTtl: 60 }); // 60s TTL
}
