package com.platform.controlplane.security;

import org.keycloak.representations.idm.UserRepresentation;
import org.keycloak.representations.idm.UserSessionRepresentation;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/security")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class UserAdminController {

    private final KeycloakAdminService keycloakAdminService;

    public UserAdminController(KeycloakAdminService keycloakAdminService) {
        this.keycloakAdminService = keycloakAdminService;
    }

    @GetMapping("/users")
    public List<UserRepresentation> getUsers() {
        return keycloakAdminService.getUsers();
    }

    @PostMapping("/users")
    public void createUser(@RequestBody UserRepresentation user, @RequestParam(required = false) String password) {
        keycloakAdminService.createUser(user, password);
    }

    @PutMapping("/users/{userId}/status")
    public void updateUserStatus(@PathVariable String userId, @RequestParam boolean enabled) {
        keycloakAdminService.updateUserStatus(userId, enabled);
    }

    @PostMapping("/users/{userId}/roles")
    public void assignRole(@PathVariable String userId, @RequestParam String roleName) {
        keycloakAdminService.assignRole(userId, roleName);
    }

    @GetMapping("/sessions")
    public List<UserSessionRepresentation> getActiveSessions() {
        return keycloakAdminService.getActiveSessions();
    }

    @DeleteMapping("/sessions/{sessionId}")
    public void revokeSession(@PathVariable String sessionId) {
        keycloakAdminService.revokeSession(sessionId);
    }
}
