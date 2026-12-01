package com.noteservice.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ErrorResponse(
        int status,
        String error,
        String message,
        List<String> messages,
        LocalDateTime timestamp) {

    public static ErrorResponse of(int status, String error, List<String> messages) {
        String mainMessage = (messages != null && !messages.isEmpty()) ? messages.get(0) : error;
        return new ErrorResponse(status, error, mainMessage, messages, LocalDateTime.now());
    }
}
