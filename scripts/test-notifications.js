const amqp = require('amqplib');

async function testNotifications() {
    const connection = await amqp.connect('amqp://guest:guest@localhost:5672');
    const channel = await connection.createChannel();
    
    // Simulate a workflow failure event
    const workflowEvent = {
        eventId: "evt_" + Date.now(),
        eventType: "WORKFLOW_FAILED",
        tenantId: "platform",
        workflowId: "order_processing_v2",
        workflowExecutionId: "exec_12345",
        reason: "Payment gateway timeout"
    };

    console.log("Publishing WORKFLOW_FAILED to exchange.event.workflow...");
    channel.publish('exchange.event.workflow', 'event.workflow.failed.0', Buffer.from(JSON.stringify(workflowEvent)));
    
    // Simulate a customer order created event
    const commerceEvent = {
        eventId: "evt_" + (Date.now() + 1),
        eventType: "ORDER_CREATED",
        tenantId: "platform",
        customerId: "cust_101",
        orderId: "ord_888999"
    };

    console.log("Publishing ORDER_CREATED to exchange.event.commerce...");
    channel.publish('exchange.event.commerce', 'event.commerce.order.created', Buffer.from(JSON.stringify(commerceEvent)));

    // Simulate a security alert
    const securityEvent = {
        eventId: "evt_" + (Date.now() + 2),
        eventType: "SECURITY_UNUSUAL_LOGIN",
        tenantId: "platform",
        details: "Login from new IP address"
    };
    
    console.log("Publishing SECURITY_UNUSUAL_LOGIN to exchange.event.security...");
    channel.publish('exchange.event.security', 'event.security.login', Buffer.from(JSON.stringify(securityEvent)));

    setTimeout(() => {
        connection.close();
        process.exit(0);
    }, 1000);
}

testNotifications().catch(console.error);
