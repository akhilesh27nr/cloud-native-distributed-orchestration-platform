package com.platform.controlplane.security;

import org.keycloak.admin.client.Keycloak;
import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.RoleRepresentation;
import org.keycloak.representations.idm.UserRepresentation;
import org.keycloak.representations.idm.UserSessionRepresentation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;

@Service
public class KeycloakAdminService {

    private final Keycloak keycloak;
    private final String targetRealm;
    private final String clientId;

    public KeycloakAdminService(Keycloak keycloak, 
                                @Value("${keycloak.target-realm:platform-realm}") String targetRealm,
                                @Value("${keycloak.target-client:platform-frontend}") String clientId) {
        this.keycloak = keycloak;
        this.targetRealm = targetRealm;
        this.clientId = clientId;
    }

    public List<UserRepresentation> getUsers() {
        return keycloak.realm(targetRealm).users().list();
    }

    public void createUser(UserRepresentation user, String password) {
        user.setEnabled(true);
        if (password != null) {
            CredentialRepresentation cred = new CredentialRepresentation();
            cred.setType(CredentialRepresentation.PASSWORD);
            cred.setValue(password);
            cred.setTemporary(false);
            user.setCredentials(Collections.singletonList(cred));
        }
        keycloak.realm(targetRealm).users().create(user);
    }

    public void updateUserStatus(String userId, boolean enabled) {
        UserRepresentation user = keycloak.realm(targetRealm).users().get(userId).toRepresentation();
        user.setEnabled(enabled);
        keycloak.realm(targetRealm).users().get(userId).update(user);
    }

    public void assignRole(String userId, String roleName) {
        RoleRepresentation role = keycloak.realm(targetRealm).roles().get(roleName).toRepresentation();
        keycloak.realm(targetRealm).users().get(userId).roles().realmLevel().add(Collections.singletonList(role));
    }

    public List<UserSessionRepresentation> getActiveSessions() {
        String clientUuid = keycloak.realm(targetRealm).clients().findByClientId(clientId).get(0).getId();
        return keycloak.realm(targetRealm).clients().get(clientUuid).getUserSessions(-1, -1);
    }

    public void revokeSession(String sessionId) {
        keycloak.realm(targetRealm).deleteSession(sessionId);
    }
}
