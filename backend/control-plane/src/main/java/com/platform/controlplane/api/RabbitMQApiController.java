package com.platform.controlplane.api;

import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/rabbitmq")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class RabbitMQApiController {

    private final RestTemplate restTemplate = new RestTemplate();
    private final String rabbitManagementUrl = "http://localhost:15672/api";

    private HttpEntity<String> createAuthEntity() {
        HttpHeaders headers = new HttpHeaders();
        headers.setBasicAuth("guest", "guest");
        headers.setContentType(MediaType.APPLICATION_JSON);
        return new HttpEntity<>(headers);
    }

    @GetMapping("/queues")
    public ResponseEntity<?> getQueues() {
        try {
            ResponseEntity<String> response = restTemplate.exchange(
                    rabbitManagementUrl + "/queues",
                    HttpMethod.GET,
                    createAuthEntity(),
                    String.class
            );
            return ResponseEntity.status(response.getStatusCode()).body(response.getBody());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/queues/{vhost}/{name}/contents")
    public ResponseEntity<?> purgeQueue(@PathVariable String vhost, @PathVariable String name) {
        try {
            // vhost needs to be url encoded, usually %2F for /
            String encodedVhost = vhost.replace("/", "%2F");
            ResponseEntity<String> response = restTemplate.exchange(
                    rabbitManagementUrl + "/queues/" + encodedVhost + "/" + name + "/contents",
                    HttpMethod.DELETE,
                    createAuthEntity(),
                    String.class
            );
            return ResponseEntity.status(response.getStatusCode()).body(response.getBody());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", e.getMessage()));
        }
    }
}
