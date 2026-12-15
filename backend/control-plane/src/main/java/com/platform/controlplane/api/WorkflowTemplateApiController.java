package com.platform.controlplane.api;

import com.platform.controlplane.domain.WorkflowTemplate;
import com.platform.controlplane.repository.WorkflowTemplateRepository;
import com.platform.controlplane.security.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.CacheControl;
import jakarta.validation.Valid;

import java.time.OffsetDateTime;
import java.util.concurrent.TimeUnit;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workflow-templates")
@PreAuthorize("hasAnyRole('OPERATOR', 'PLATFORM_ADMIN')")
public class WorkflowTemplateApiController {

    private final WorkflowTemplateRepository templateRepository;

    public WorkflowTemplateApiController(WorkflowTemplateRepository templateRepository) {
        this.templateRepository = templateRepository;
    }

    @GetMapping
    @Cacheable(value = "platform-metadata", key = "T(com.platform.controlplane.security.TenantContext).getTenantId() + '-templates-all'")
    public ResponseEntity<List<WorkflowTemplate>> getAllTemplates() {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate())
            .body(templateRepository.findAll());
    }

    @GetMapping("/published")
    @Cacheable(value = "platform-metadata", key = "T(com.platform.controlplane.security.TenantContext).getTenantId() + '-templates-published'")
    public ResponseEntity<List<WorkflowTemplate>> getPublishedTemplates() {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate())
            .body(templateRepository.findByPublishedTrue());
    }

    @GetMapping("/category/{category}")
    @Cacheable(value = "platform-metadata", key = "T(com.platform.controlplane.security.TenantContext).getTenantId() + '-templates-cat-' + #category")
    public ResponseEntity<List<WorkflowTemplate>> getByCategory(@PathVariable String category) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate())
            .body(templateRepository.findByCategory(category));
    }

    @GetMapping("/{id}")
    @Cacheable(value = "platform-metadata", key = "T(com.platform.controlplane.security.TenantContext).getTenantId() + '-template-' + #id")
    public ResponseEntity<WorkflowTemplate> getTemplate(@PathVariable UUID id) {
        return templateRepository.findById(id)
            .map(t -> ResponseEntity.ok().cacheControl(CacheControl.maxAge(10, TimeUnit.MINUTES).cachePrivate()).body(t))
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<WorkflowTemplate> createTemplate(@Valid @RequestBody WorkflowTemplate template) {
        template.setCreatedBy(getCurrentUser());
        UUID tenantId = TenantContext.getTenantId();
        if (template.getTenantId() == null && tenantId != null) template.setTenantId(tenantId);
        template.setCreatedAt(OffsetDateTime.now());
        template.setUpdatedAt(OffsetDateTime.now());
        return ResponseEntity.ok(templateRepository.save(template));
    }

    @PutMapping("/{id}")
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<WorkflowTemplate> updateTemplate(@PathVariable UUID id, @Valid @RequestBody WorkflowTemplate updates) {
        return templateRepository.findById(id).map(t -> {
            if (updates.getName() != null) t.setName(updates.getName());
            if (updates.getDescription() != null) t.setDescription(updates.getDescription());
            if (updates.getCategory() != null) t.setCategory(updates.getCategory());
            if (updates.getTags() != null) t.setTags(updates.getTags());
            if (updates.getDefinitionJson() != null) t.setDefinitionJson(updates.getDefinitionJson());
            if (updates.getTemplateVersion() != null) t.setTemplateVersion(updates.getTemplateVersion());
            t.setPublished(updates.isPublished());
            t.setUpdatedAt(OffsetDateTime.now());
            return ResponseEntity.ok(templateRepository.save(t));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/publish")
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<WorkflowTemplate> togglePublish(@PathVariable UUID id, @RequestParam boolean published) {
        return templateRepository.findById(id).map(t -> {
            t.setPublished(published);
            t.setUpdatedAt(OffsetDateTime.now());
            return ResponseEntity.ok(templateRepository.save(t));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/clone")
    @CacheEvict(value = "platform-metadata", allEntries = true)
    public ResponseEntity<WorkflowTemplate> cloneTemplate(@PathVariable UUID id, @RequestBody(required = false) WorkflowTemplate overrides) {
        return templateRepository.findById(id).map(source -> {
            WorkflowTemplate clone = new WorkflowTemplate();
            clone.setName((overrides != null && overrides.getName() != null) ? overrides.getName() : source.getName() + " (Clone)");
            clone.setDescription(source.getDescription());
            clone.setCategory(source.getCategory());
            clone.setTags(source.getTags());
            clone.setDefinitionJson(source.getDefinitionJson());
            clone.setTemplateVersion("1.0.0");
            clone.setPublished(false);
            clone.setCreatedBy(getCurrentUser());
            clone.setTenantId(source.getTenantId());
            clone.setCreatedAt(OffsetDateTime.now());
            clone.setUpdatedAt(OffsetDateTime.now());

            // Increment original use count
            source.setUseCount(source.getUseCount() + 1);
            templateRepository.save(source);

            return ResponseEntity.ok(templateRepository.save(clone));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTemplate(@PathVariable UUID id) {
        if (!templateRepository.existsById(id)) return ResponseEntity.notFound().build();
        templateRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private String getCurrentUser() {
        try { return SecurityContextHolder.getContext().getAuthentication().getName(); }
        catch (Exception e) { return "system"; }
    }
}
