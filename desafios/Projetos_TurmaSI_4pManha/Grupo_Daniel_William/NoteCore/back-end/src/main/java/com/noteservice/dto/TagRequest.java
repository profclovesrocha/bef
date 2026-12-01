package com.noteservice.dto;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;

/**
 * =========================================================================
 * [PESSOA 2 - BACKEND DE RECURSOS]
 * DTO para associação incremental de tags a uma nota existente.
 * =========================================================================
 */
public record TagRequest(

        /**
         * [PESSOA 2] Lista de tags a serem adicionadas.
         * @NotEmpty valida que o array não seja nulo e contenha pelo menos um item.
         */
        @NotEmpty(message = "A lista de tags não pode estar vazia")
        List<String> tags) {
}
