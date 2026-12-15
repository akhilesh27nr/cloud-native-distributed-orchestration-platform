const axios = require('axios');
const crypto = require('crypto');

const BASE_URL = 'http://localhost:3001/api';

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulateOrderFlow(customerIndex) {
  const sessionId = 'SES-' + crypto.randomUUID().substring(0, 8);
  const headers = { 'x-session-id': sessionId };

  console.log(`[Customer ${customerIndex}] Starting order flow with Session: ${sessionId}`);

  try {
    // 1. Add to cart
    await axios.post(`${BASE_URL}/v1/cart`, {
      productId: 'PROD-001',
      quantity: 1
    }, { headers });
    
    await axios.post(`${BASE_URL}/v1/cart`, {
      productId: 'PROD-002',
      quantity: 2
    }, { headers });

    console.log(`[Customer ${customerIndex}] Added items to cart.`);

    // 2. Checkout
    const checkoutRes = await axios.post(`${BASE_URL}/v1/checkout`, {
      customerName: `Test Customer ${customerIndex}`,
      email: `customer${customerIndex}@example.com`,
      address: '123 Tech Street, Bangalore'
    }, { headers });

    const orderId = checkoutRes.data.orderId;
    console.log(`[Customer ${customerIndex}] Checkout successful. Order ID: ${orderId}`);

    // 3. Monitor Delivery
    let delivered = false;
    let attempts = 0;

    while (!delivered && attempts < 30) {
      await delay(5000); // Poll every 5s
      attempts++;
      
      try {
        const orderRes = await axios.get(`${BASE_URL}/v1/orders/${orderId}`, { headers });
        const order = orderRes.data;
        
        console.log(`[Customer ${customerIndex}] Polling status -> Order: ${order.orderStatus} | Workflow: ${order.workflowStatus}`);
        
        if (order.orderStatus === 'DELIVERED') {
          console.log(`[Customer ${customerIndex}] 🎉 Package Delivered!`);
          delivered = true;
        } else if (order.orderStatus === 'FAILED') {
          console.log(`[Customer ${customerIndex}] ❌ Order Failed.`);
          break;
        }
      } catch (err) {
        // Just continue polling
      }
    }

    if (!delivered) {
      console.log(`[Customer ${customerIndex}] ⚠️ Timed out waiting for delivery.`);
    }

  } catch (error) {
    console.error(`[Customer ${customerIndex}] Error:`, error.response ? error.response.data : error.message);
  }
}

async function runLoadSimulation() {
  console.log("🚀 Starting Load Simulation for 10 customers...");
  const promises = [];
  
  for (let i = 1; i <= 10; i++) {
    // Stagger orders slightly
    await delay(Math.random() * 2000);
    promises.push(simulateOrderFlow(i));
  }

  await Promise.all(promises);
  console.log("🏁 Load Simulation completed.");
}

runLoadSimulation();
