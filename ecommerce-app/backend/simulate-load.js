const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const API_BASE = 'http://localhost:3001/api';

async function emitEvent(sessionId, customerEmail, eventType, metadata = {}) {
  try {
    await axios.post(`${API_BASE}/v1/events/customer-activity`, {
      eventId: uuidv4(),
      eventType,
      sessionId,
      customerId: customerEmail,
      sourceApplication: 'SHOPSPHERE',
      timestamp: new Date().toISOString(),
      metadata
    });
  } catch (err) {
    console.warn(`[Event Failed] ${eventType}: ${err.message}`);
  }
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function simulateCheckout(i) {
  const sessionId = uuidv4();
  const email = `user${i}@example.com`;

  // Simulate user journey
  await emitEvent(sessionId, email, 'USER_LOGGED_IN');
  await sleep(100);
  await emitEvent(sessionId, email, 'HOMEPAGE_VIEWED');
  await sleep(100);
  await emitEvent(sessionId, email, 'PRODUCT_SEARCHED', { query: 'shoes' });
  await sleep(100);
  await emitEvent(sessionId, email, 'PRODUCT_VIEWED', { productId: 'prod_1' });
  await sleep(100);
  await emitEvent(sessionId, email, 'PRODUCT_ADDED_TO_CART', { productId: 'prod_1', quantity: 1 });
  await sleep(100);
  await emitEvent(sessionId, email, 'PRODUCT_VIEWED', { productId: 'prod_2' });
  await sleep(100);
  await emitEvent(sessionId, email, 'PRODUCT_ADDED_TO_CART', { productId: 'prod_2', quantity: 2 });
  await sleep(100);
  await emitEvent(sessionId, email, 'CHECKOUT_STARTED');
  await sleep(100);

  const payload = {
    customerName: `User ${i}`,
    customerEmail: email,
    customerPhone: `98765000${String(i).padStart(2, '0')}`,
    shippingAddress: {
      line1: `${i}00 Tech Park Road`,
      city: 'Bengaluru',
      state: 'Karnataka',
      pin: '560001',
    },
    paymentMethod: 'Cash on Delivery',
    items: [
      { productId: "prod_1", quantity: 1, price: 29.99 },
      { productId: "prod_2", quantity: 2, price: 14.99 }
    ]
  };

  try {
    const res = await axios.post(`${API_BASE}/checkout/${sessionId}`, payload, {
      headers: { 'Idempotency-Key': uuidv4() }
    });
    console.log(`[Request ${i}] SUCCESS: Order ID ${res.data.orderId}`);
  } catch (err) {
    console.error(`[Request ${i}] FAILED: ${err.response ? JSON.stringify(err.response.data) : err.message}`);
  }
}

async function run() {
  console.log('Starting 10 concurrent customer journeys and checkouts...');
  const promises = [];
  for (let i = 1; i <= 10; i++) {
    promises.push(simulateCheckout(i));
  }
  await Promise.all(promises);
  console.log('All 10 journeys completed!');
}

run();
