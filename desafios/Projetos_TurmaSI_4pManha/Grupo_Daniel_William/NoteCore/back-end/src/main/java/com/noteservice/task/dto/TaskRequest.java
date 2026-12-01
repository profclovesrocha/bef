package com.noteservice.task.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TaskRequest(
    @NotBlank(message = "O título da tarefa é obrigatório")
    @Size(max = 200, message = "O título deve ter no máximo 200 caracteres")
    String title,
    Long relatedNoteId,
    String date,
    String status
) {}

