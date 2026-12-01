package com.noteservice.strategy;

import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Interface Strategy para desacoplamento e polimorfismo dos tipos de nota.
 * =========================================================================
 *
 * Cada tipo de nota implementa esta interface, encapsulando validação,
 * instanciação, atualização e conversão DTO.
 */
public interface NoteTypeHandler {

    NoteType getType();

    void validate(NoteRequest request);

    Note create(NoteRequest request);

    void update(Note note, NoteRequest request);

    NoteResponse toResponse(Note note);
}
