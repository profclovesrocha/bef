package com.noteservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.noteservice.model.NoteType;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * DTO Imutável (Java 21 Record) de resposta serializada para o cliente (View JSON).
 *
 * DEMARCAÇÃO DE RESPONSABILIDADES:
 * - [PESSOA 1 - BACKEND CORE]: id, type, title, content, items, createdAt, updatedAt e @JsonInclude(NON_NULL).
 * - [PESSOA 2 - BACKEND DE RECURSOS]: category, author, tags.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record NoteResponse(

        // =========================================================================
        // [PESSOA 1 - BACKEND CORE] Dados Centrais de Domínio
        // =========================================================================

        Long id,
        NoteType type,
        String title,

        // =========================================================================
        // [PESSOA 2 - BACKEND DE RECURSOS] Metadados Taxonômicos e Autoria
        // =========================================================================

        /**
         * [PESSOA 2] Categoria da nota.
         */
        String category,

        /**
         * [PESSOA 2] Autor da anotação.
         */
        String author,

        /**
         * [PESSOA 2] Conjunto de tags associadas (únicas).
         */
        Set<String> tags,

        // =========================================================================
        // [PESSOA 1 - BACKEND CORE] Carga Útil e Timestamps
        // =========================================================================

        String content,
        List<ChecklistItemDto> items,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        Boolean favorite,
        Boolean deleted,
        String urgency,
        Boolean completed) {
}
