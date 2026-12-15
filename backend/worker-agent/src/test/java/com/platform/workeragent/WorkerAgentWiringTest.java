package com.platform.workeragent;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionRequest;
import com.platform.workeragent.client.ShopSphereClient;
import com.platform.workeragent.providers.*;
import com.platform.workeragent.service.TaskLogBufferService;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.Queue;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class WorkerAgentWiringTest {

    @Test
    void rabbitConfigUsesShardedQueuesWithMatchingDlxArgs() {
        WorkerRabbitConfig config = new WorkerRabbitConfig();
        String[] queues = config.shardedQueues();
        assertArrayEquals(new String[]{
                "queue.task.delivery.0",
                "queue.task.delivery.1",
                "queue.task.delivery.2",
                "queue.task.delivery.3"
        }, queues);

        Declarables declarables = config.workerTaskQueueTopology();
        List<Queue> declaredQueues = declarables.getDeclarablesByType(Queue.class);
        assertTrue(declaredQueues.stream().anyMatch(q ->
                "queue.task.delivery.0".equals(q.getName())
                        && "exchange.dlx".equals(q.getArguments().get("x-dead-letter-exchange"))
                        && "dlq.route".equals(q.getArguments().get("x-dead-letter-routing-key"))
                        && Boolean.TRUE.equals(q.getArguments().get("x-single-active-consumer"))));
    }

    @Test
    void approvalDecisionHandlerEvaluatesWeightGramsAndRoutesManualReview() throws Exception {
        RestTemplate restTemplate = mock(RestTemplate.class);
        ObjectNode pkg = JsonNodeFactory.instance.objectNode();
        pkg.put("weightGrams", 15000);
        pkg.put("fragile", true);
        pkg.put("restricted", false);

        when(restTemplate.getForObject(anyString(), eq(com.fasterxml.jackson.databind.JsonNode.class)))
                .thenReturn(pkg);

        ApprovalDecisionHandler handler = new ApprovalDecisionHandler(restTemplate);
        TaskExecutionRequest request = new TaskExecutionRequest();
        request.setExecutionId(UUID.randomUUID());
        request.setHandlerKey("approval_decision");
        request.setInputPayload("{\"orderId\":\"ORD-1\",\"packageId\":\"PKG-1\",\"totalAmount\":100}");

        TaskExecutionContext context = new TaskExecutionContext(request, (m, s) -> {}, p -> {});
        ExecutionResult result = handler.handle(context);

        assertEquals(ExecutionStatus.WAITING_FOR_EVENT, result.getStatus());
        assertEquals("MANUAL_REVIEW_REQUIRED", result.getResultData().get("approvalDecision"));
    }

    @Test
    void shopSphereClientSendsAuthHeadersAndUpdatesPackageStatus() {
        RestTemplateBuilder builder = new RestTemplateBuilder();
        ShopSphereClient client = new ShopSphereClient(
                "http://localhost:3001",
                "11111111-1111-1111-1111-111111111111",
                "worker-internal.secretkey",
                builder
        );

        RestTemplate internalTemplate = (RestTemplate) org.springframework.test.util.ReflectionTestUtils.getField(client, "restTemplate");
        assertNotNull(internalTemplate);
        MockRestServiceServer server = MockRestServiceServer.createServer(internalTemplate);
        server.expect(requestTo("http://localhost:3001/internal/v1/packages/PKG-99/status"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Tenant-ID", "11111111-1111-1111-1111-111111111111"))
                .andExpect(header("Authorization", "ApiKey worker-internal.secretkey"))
                .andRespond(withSuccess("{\"updated\":true}", MediaType.APPLICATION_JSON));

        assertTrue(client.updatePackageStatus("PKG-99", "APPROVED"));
        server.verify();
    }

    @Test
    void inProcessProviderRegistersApprovalDecisionHandler() {
        InProcessTaskExecutionProvider provider = new InProcessTaskExecutionProvider(
                Executors.newSingleThreadExecutor(),
                mock(TaskLogBufferService.class),
                mock(ProcessPaymentHandler.class),
                mock(UpdateInventoryHandler.class),
                mock(SendOrderEmailHandler.class),
                mock(TrackAnalyticsHandler.class),
                mock(ValidateOrderHandler.class),
                mock(FraudRiskCheckHandler.class),
                mock(ReserveInventoryHandler.class),
                mock(CreatePickingTaskHandler.class),
                mock(PackProductsHandler.class),
                mock(AutomaticPackagingApprovalHandler.class),
                mock(ManualPackagingApprovalHandler.class),
                mock(ApprovalDecisionHandler.class),
                mock(GenerateShippingLabelHandler.class),
                mock(DispatchPackageHandler.class),
                mock(TrackDeliveryHandler.class),
                mock(CompleteDeliveryHandler.class),
                mock(SendOrderNotificationHandler.class),
                mock(SendConfirmationHandler.class),
                mock(RefundPaymentHandler.class),
                mock(ReleaseInventoryHandler.class),
                mock(OrderFailureHandler.class)
        );
        assertTrue(provider.getHandlerRegistry().containsKey("approval_decision"));
    }
}
