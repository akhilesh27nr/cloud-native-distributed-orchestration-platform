package com.platform.controlplane.health;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

@Component("advancedMinioHealthIndicator")
@ConditionalOnProperty(name = "management.health.minio.enabled", havingValue = "true", matchIfMissing = true)
public class AdvancedMinioHealthIndicator extends AbstractAdvancedHealthIndicator {

    private final RestTemplate restTemplate = new RestTemplate();
    
    @Value("${minio.url:http://localhost:9000}")
    private String minioUrl;

    @Override
    protected boolean check() throws Exception {
        String healthUrl = minioUrl + "/minio/health/live";
        restTemplate.getForEntity(healthUrl, String.class);
        return true;
    }
}
