package com.noteservice.task.dto;

import java.time.LocalDateTime;

public record TaskResponse(
    Long id,
    String title,
    Long relatedNoteId,
    String date,
    String status,
    LocalDateTime createdAt,
    LocalDateTime updatedAt
) {}

