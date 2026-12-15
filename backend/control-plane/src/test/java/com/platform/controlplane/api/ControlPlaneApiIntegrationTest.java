package com.platform.controlplane.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class ControlPlaneApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void testGetWorkflows_unauthorized() throws Exception {
        // Without auth headers, should return 401
        mockMvc.perform(get("/api/v1/workflows"))
               .andExpect(status().isUnauthorized());
    }

    @Test
    void testActuatorHealth_public() throws Exception {
        // Actuator health should be accessible
        mockMvc.perform(get("/actuator/health"))
               .andExpect(status().isOk());
    }
}
