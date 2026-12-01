package com.noteservice.strategy;

import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.InvalidNoteException;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;
import com.noteservice.model.TextNote;
import org.springframework.stereotype.Component;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE] Padrão Strategy para Notas de Texto Puro (TextNote)
 * =========================================================================
 *
 * Responsável por validar, instanciar e manipular anotações do tipo TEXT.
 * A Pessoa 2 complementou o método toResponse() para transferir os metadados (category, author, tags).
 */
@Component
public class TextNoteHandler implements NoteTypeHandler {

    private static final int MAX_LENGTH = 5000;

    @Override
    public NoteType getType() {
        return NoteType.TEXT;
    }

    // [PESSOA 1] Validação específica para notas de texto puro
    @Override
    public void validate(NoteRequest request) {
        if (request.content() == null || request.content().isBlank()) {
            throw new InvalidNoteException("Nota de texto exige o campo 'content'");
        }
        if (request.content().length() > MAX_LENGTH) {
            throw new InvalidNoteException("O conteúdo da nota de texto deve ter no máximo " + MAX_LENGTH + " caracteres");
        }
    }

    // [PESSOA 1] Instanciação da entidade TextNote
    @Override
    public Note create(NoteRequest request) {
        TextNote note = new TextNote();
        note.setContent(request.content());
        return note;
    }

    // [PESSOA 1] Atualização do conteúdo específico de TextNote
    @Override
    public void update(Note note, NoteRequest request) {
        ((TextNote) note).setContent(request.content());
    }

    // [PESSOA 1 + PESSOA 2] Mapeamento para DTO NoteResponse incluindo metadados da Pessoa 2
    @Override
    public NoteResponse toResponse(Note note) {
        TextNote n = (TextNote) note;
        return new NoteResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getCategory(),    // [PESSOA 2] Categoria
                n.getAuthor(),      // [PESSOA 2] Autor
                n.getTags(),        // [PESSOA 2] Tags
                n.getContent(),
                null,
                n.getCreatedAt(),
                n.getUpdatedAt(),
                n.isFavorite(),
                n.isDeleted(),
                n.getUrgency(),
                n.isCompleted()
        );
    }
}
