package com.noteservice.strategy;

import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.InvalidNoteException;
import com.noteservice.model.MarkdownNote;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;
import org.springframework.stereotype.Component;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE] Padrão Strategy para Notas Markdown (MarkdownNote)
 * =========================================================================
 *
 * Responsável por validar, instanciar e manipular anotações do tipo MARKDOWN.
 * A Pessoa 2 complementou o método toResponse() para transferir os metadados (category, author, tags).
 */
@Component
public class MarkdownNoteHandler implements NoteTypeHandler {

    private static final int MAX_LENGTH = 20000;

    @Override
    public NoteType getType() {
        return NoteType.MARKDOWN;
    }

    // [PESSOA 1] Validação específica para notas markdown
    @Override
    public void validate(NoteRequest request) {
        if (request.content() == null || request.content().isBlank()) {
            throw new InvalidNoteException("Nota markdown exige o campo 'content'");
        }
        if (request.content().length() > MAX_LENGTH) {
            throw new InvalidNoteException("O conteúdo da nota markdown deve ter no máximo " + MAX_LENGTH + " caracteres");
        }
    }

    // [PESSOA 1] Instanciação da entidade MarkdownNote
    @Override
    public Note create(NoteRequest request) {
        MarkdownNote note = new MarkdownNote();
        note.setMarkdown(request.content());
        return note;
    }

    // [PESSOA 1] Atualização do conteúdo de MarkdownNote
    @Override
    public void update(Note note, NoteRequest request) {
        ((MarkdownNote) note).setMarkdown(request.content());
    }

    // [PESSOA 1 + PESSOA 2] Mapeamento para DTO NoteResponse incluindo metadados da Pessoa 2
    @Override
    public NoteResponse toResponse(Note note) {
        MarkdownNote n = (MarkdownNote) note;
        return new NoteResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getCategory(),    // [PESSOA 2] Categoria
                n.getAuthor(),      // [PESSOA 2] Autor
                n.getTags(),        // [PESSOA 2] Tags
                n.getMarkdown(),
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
