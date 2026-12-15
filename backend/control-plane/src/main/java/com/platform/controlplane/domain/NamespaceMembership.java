package com.platform.controlplane.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "namespace_memberships", 
       uniqueConstraints = @UniqueConstraint(columnNames = {"namespace_id", "identity_subject"}))
public class NamespaceMembership {

    public enum NamespaceRole {
        NAMESPACE_ADMIN,
        OPERATOR,
        VIEWER
    }

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "namespace_id", nullable = false)
    private Namespace namespace;

    @Column(name = "identity_subject", nullable = false)
    private String identitySubject;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 50)
    private NamespaceRole role;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public NamespaceMembership() {
        this.id = UUID.randomUUID();
    }

    public NamespaceMembership(Namespace namespace, String identitySubject, NamespaceRole role) {
        this();
        this.namespace = namespace;
        this.identitySubject = identitySubject;
        this.role = role;
    }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Namespace getNamespace() {
        return namespace;
    }

    public void setNamespace(Namespace namespace) {
        this.namespace = namespace;
    }

    public String getIdentitySubject() {
        return identitySubject;
    }

    public void setIdentitySubject(String identitySubject) {
        this.identitySubject = identitySubject;
    }

    public NamespaceRole getRole() {
        return role;
    }

    public void setRole(NamespaceRole role) {
        this.role = role;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
