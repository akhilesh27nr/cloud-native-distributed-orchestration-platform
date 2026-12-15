package com.platform.controlplane.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.controlplane.domain.BusinessRule;
import com.platform.controlplane.repository.BusinessRuleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardEvaluationContext;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RuleEngineService {

    private static final Logger log = LoggerFactory.getLogger(RuleEngineService.class);
    private final BusinessRuleRepository ruleRepository;
    private final ObjectMapper objectMapper;
    private final ExpressionParser parser;

    public RuleEngineService(BusinessRuleRepository ruleRepository, ObjectMapper objectMapper) {
        this.ruleRepository = ruleRepository;
        this.objectMapper = objectMapper;
        this.parser = new SpelExpressionParser();
    }

    public List<BusinessRule> evaluateRules(UUID tenantId, String payloadJson) {
        List<BusinessRule> rules = ruleRepository.findByTenantIdAndIsActiveTrueOrderByPriorityDesc(tenantId);
        if (rules.isEmpty()) return List.of();

        StandardEvaluationContext context = new StandardEvaluationContext();
        try {
            Map<String, Object> payloadMap = objectMapper.readValue(payloadJson, Map.class);
            context.setVariable("payload", payloadMap);
        } catch (Exception e) {
            log.warn("Failed to parse payload for rule evaluation: {}", e.getMessage());
            return List.of();
        }

        return rules.stream().filter(rule -> {
            try {
                Boolean result = parser.parseExpression(rule.getConditionExpression()).getValue(context, Boolean.class);
                return Boolean.TRUE.equals(result);
            } catch (Exception e) {
                log.warn("Rule '{}' failed evaluation: {}", rule.getName(), e.getMessage());
                return false;
            }
        }).collect(Collectors.toList());
    }
}
