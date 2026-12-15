package com.platform.workeragent.providers;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.platform.executionspi.ExecutionResult;
import com.platform.executionspi.ExecutionStatus;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

public abstract class BaseValidatingTaskHandler<I, O> implements TaskHandler {

    protected final ObjectMapper objectMapper = new ObjectMapper().configure(com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    private final Validator validator;
    private final Class<I> inputClass;
    private final Class<O> outputClass;

    public BaseValidatingTaskHandler(Class<I> inputClass, Class<O> outputClass) {
        this.inputClass = inputClass;
        this.outputClass = outputClass;
        ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
        this.validator = factory.getValidator();
    }

    @Override
    public ExecutionResult handle(TaskExecutionContext context) throws Exception {
        context.logStructured("INFO", "TASK_RECEIVED", "Task received by handler", Map.of("handler", getClass().getSimpleName()));
        
        String payload = context.getRequest().getInputPayload();
        I input;
        
        try {
            if (payload == null || payload.isBlank()) {
                input = objectMapper.readValue("{}", inputClass);
            } else {
                input = objectMapper.readValue(payload, inputClass);
            }
        } catch (Exception e) {
            context.logStructured("ERROR", "INVALID_INPUT_FORMAT", "Failed to parse input payload", Map.of("error", e.getMessage()));
            return new ExecutionResult(1, ExecutionStatus.FAILED, "Invalid input payload format: " + e.getMessage(), "INVALID_INPUT", "VALIDATION", false, null, null);
        }

        // Validate Input
        Set<ConstraintViolation<I>> inputViolations = validator.validate(input);
        if (!inputViolations.isEmpty()) {
            String errors = inputViolations.stream().map(v -> v.getPropertyPath() + " " + v.getMessage()).collect(Collectors.joining(", "));
            context.logStructured("ERROR", "INVALID_INPUT", "Input validation failed", Map.of("errors", errors));
            return new ExecutionResult(1, ExecutionStatus.FAILED, "Input validation failed: " + errors, "INVALID_INPUT", "VALIDATION", false, null, null);
        }

        context.logStructured("INFO", "HANDLER_STARTED", "Executing business logic", null);
        
        // Execute Business Logic
        O output;
        try {
            output = executeBusinessLogic(input, context);
        } catch (Exception e) {
            context.logStructured("ERROR", "HANDLER_FAILED", "Business logic execution failed", Map.of("error", e.getMessage()));
            throw e;
        }

        // Validate Output
        if (output != null) {
            Set<ConstraintViolation<O>> outputViolations = validator.validate(output);
            if (!outputViolations.isEmpty()) {
                String errors = outputViolations.stream().map(v -> v.getPropertyPath() + " " + v.getMessage()).collect(Collectors.joining(", "));
                context.logStructured("ERROR", "INVALID_OUTPUT", "Output validation failed", Map.of("errors", errors));
                return new ExecutionResult(1, ExecutionStatus.FAILED, "Output validation failed: " + errors, "INVALID_OUTPUT", "VALIDATION", false, null, null);
            }
        }

        context.logStructured("INFO", "HANDLER_COMPLETED", "Business logic executed successfully", null);
        
        // Map output to resultData
        Map<String, String> resultData = null;
        if (output != null) {
            JsonNode outputNode = objectMapper.valueToTree(output);
            if (outputNode.isObject()) {
                Map<String, Object> map = objectMapper.convertValue(outputNode, Map.class);
                resultData = map.entrySet().stream()
                        .filter(e -> e.getValue() != null)
                        .collect(Collectors.toMap(Map.Entry::getKey, e -> String.valueOf(e.getValue())));
            }
        }

        return new ExecutionResult(0, ExecutionStatus.SUCCEEDED, null, resultData, null);
    }

    protected abstract O executeBusinessLogic(I input, TaskExecutionContext context) throws Exception;
}
