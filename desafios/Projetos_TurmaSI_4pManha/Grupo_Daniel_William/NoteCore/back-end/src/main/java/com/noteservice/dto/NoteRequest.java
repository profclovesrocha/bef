package com.noteservice.dto;

import com.noteservice.model.NoteType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * DTO Imutável (Java 21 Record) para criação e atualização de anotações.
 *
 * DEMARCAÇÃO DE RESPONSABILIDADES:
 * - [PESSOA 1 - BACKEND CORE]: type, title, content, items e anotações de Bean Validation (@Valid, @NotBlank, @NotNull).
 * - [PESSOA 2 - BACKEND DE RECURSOS]: category, author, tags.
 */
public record NoteRequest(

        // =========================================================================
        // [PESSOA 1 - BACKEND CORE] Dados Essenciais e Validações
        // =========================================================================

        @NotNull(message = "O tipo da nota é obrigatório")
        NoteType type,

        @NotBlank(message = "O título é obrigatório")
        @Size(max = 120, message = "O título deve ter no máximo 120 caracteres")
        String title,

        // =========================================================================
        // [PESSOA 2 - BACKEND DE RECURSOS] Metadados Taxonômicos e Autoria
        // =========================================================================

        /**
         * [PESSOA 2] Categoria da nota (opcional, máximo 50 caracteres).
         */
        @Size(max = 50, message = "A categoria deve ter no máximo 50 caracteres")
        String category,

        /**
         * [PESSOA 2] Autor da anotação (opcional, máximo 100 caracteres).
         */
        @Size(max = 100, message = "O autor deve ter no máximo 100 caracteres")
        String author,

        /**
         * [PESSOA 2] Lista de tags associadas (opcional).
         */
        List<String> tags,

        // =========================================================================
        // [PESSOA 1 - BACKEND CORE] Carga Útil Específica dos Tipos Polimórficos
        // =========================================================================

        /**
         * [PESSOA 1] Conteúdo textual (utilizado por TEXT e MARKDOWN).
         */
        String content,

        /**
         * [PESSOA 1] Coleção de tarefas (utilizado exclusivamente por CHECKLIST).
         */
        @Valid
        List<ChecklistItemDto> items,

        String urgency,
        Boolean favorite,
        Boolean deleted,
        Boolean completed) {

    public NoteRequest(NoteType type, String title, String category, String author,
                       List<String> tags, String content, List<ChecklistItemDto> items) {
        this(type, title, category, author, tags, content, items, "media", false, false, null);
    }

    public NoteRequest(NoteType type, String title, String category, String author,
                       List<String> tags, String content, List<ChecklistItemDto> items,
                       String urgency, Boolean favorite, Boolean deleted) {
        this(type, title, category, author, tags, content, items, urgency, favorite, deleted, null);
    }
}
