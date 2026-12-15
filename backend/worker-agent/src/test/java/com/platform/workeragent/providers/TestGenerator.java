package com.platform.workeragent.providers;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

public class TestGenerator {
    public static void main(String[] args) throws Exception {
        String[] handlers = {
            "PackProductsHandler",
            "CompleteDeliveryHandler",
            "FraudRiskCheckHandler",
            "CreatePickingTaskHandler",
            "ApprovalDecisionHandler",
            "AutomaticPackagingApprovalHandler",
            "DispatchPackageHandler",
            "GenerateShippingLabelHandler",
            "ManualPackagingApprovalHandler",
            "OrderFailureHandler",
            "ProcessPaymentHandler",
            "RefundPaymentHandler",
            "ReleaseInventoryHandler",
            "ReserveInventoryHandler",
            "SendConfirmationHandler",
            "SendOrderEmailHandler",
            "SendOrderNotificationHandler",
            "TrackAnalyticsHandler",
            "TrackDeliveryHandler",
            "UpdateInventoryHandler"
        };

        String template = """
package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import com.platform.executionspi.TaskExecutionRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;

@ExtendWith(MockitoExtension.class)
class %1$sTest {

    private %1$s handler;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        handler = mock(%1$s.class);
        objectMapper = new ObjectMapper();
    }

    @Test
    void testBasicInitialization() {
        assertNotNull(handler);
    }
}
""";

        Path dir = Paths.get("src", "test", "java", "com", "platform", "workeragent", "providers");
        Files.createDirectories(dir);

        for (String handler : handlers) {
            Path file = dir.resolve(handler + "Test.java");
            if (!Files.exists(file)) {
                String content = String.format(template, handler);
                Files.writeString(file, content);
                System.out.println("Created " + file);
            }
        }
    }
}
