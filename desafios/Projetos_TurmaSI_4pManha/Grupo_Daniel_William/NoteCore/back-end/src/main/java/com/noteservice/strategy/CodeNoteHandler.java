package com.noteservice.strategy;

import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.InvalidNoteException;
import com.noteservice.model.CodeNote;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;
import org.springframework.stereotype.Component;

/**
 * Padrão Strategy para Notas de Código / Snippets (CodeNote).
 */
@Component
public class CodeNoteHandler implements NoteTypeHandler {

    private static final int MAX_LENGTH = 30000;

    @Override
    public NoteType getType() {
        return NoteType.CODE;
    }

    @Override
    public void validate(NoteRequest request) {
        if (request.content() == null || request.content().isBlank()) {
            throw new InvalidNoteException("Nota de código exige o campo 'content'");
        }
        if (request.content().length() > MAX_LENGTH) {
            throw new InvalidNoteException("O código deve ter no máximo " + MAX_LENGTH + " caracteres");
        }
    }

    @Override
    public Note create(NoteRequest request) {
        CodeNote note = new CodeNote();
        note.setCode(request.content());
        return note;
    }

    @Override
    public void update(Note note, NoteRequest request) {
        ((CodeNote) note).setCode(request.content());
    }

    @Override
    public NoteResponse toResponse(Note note) {
        CodeNote n = (CodeNote) note;
        return new NoteResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getCategory(),
                n.getAuthor(),
                n.getTags(),
                n.getCode(),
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

