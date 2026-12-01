package com.noteservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChecklistItemDto(
        @NotBlank(message = "O texto do item é obrigatório")
        @Size(max = 255, message = "O texto do item deve ter no máximo 255 caracteres")
        String text,
        boolean done) {
}
