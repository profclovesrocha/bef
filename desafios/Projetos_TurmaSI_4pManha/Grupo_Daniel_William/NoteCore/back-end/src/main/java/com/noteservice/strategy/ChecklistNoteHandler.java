package com.noteservice.strategy;

import com.noteservice.dto.ChecklistItemDto;
import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.InvalidNoteException;
import com.noteservice.model.ChecklistItem;
import com.noteservice.model.ChecklistNote;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE] Padrão Strategy para Notas de Checklist (ChecklistNote)
 * =========================================================================
 */
@Component
public class ChecklistNoteHandler implements NoteTypeHandler {

    private static final int MAX_ITEMS = 100;

    @Override
    public NoteType getType() {
        return NoteType.CHECKLIST;
    }

    @Override
    public void validate(NoteRequest request) {
        boolean hasItems = request.items() != null && !request.items().isEmpty();
        boolean hasContent = request.content() != null && !request.content().isBlank();
        if (!hasItems && !hasContent) {
            throw new InvalidNoteException("Checklist exige ao menos um item em 'items' ou texto em 'content'");
        }
        if (request.items() != null && request.items().size() > MAX_ITEMS) {
            throw new InvalidNoteException("Checklist deve ter no máximo " + MAX_ITEMS + " itens");
        }
    }

    @Override
    public Note create(NoteRequest request) {
        ChecklistNote note = new ChecklistNote();
        note.replaceItems(parseFromContentOrItems(request));
        return note;
    }

    @Override
    public void update(Note note, NoteRequest request) {
        ((ChecklistNote) note).replaceItems(parseFromContentOrItems(request));
    }

    @Override
    public NoteResponse toResponse(Note note) {
        ChecklistNote n = (ChecklistNote) note;
        List<ChecklistItemDto> items = n.getItems().stream()
                .map(i -> new ChecklistItemDto(i.getText(), i.isDone()))
                .toList();
        String formattedContent = items.stream()
                .map(i -> (i.done() ? "[x] " : "[ ] ") + i.text())
                .collect(Collectors.joining("\n"));

        return new NoteResponse(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getCategory(),
                n.getAuthor(),
                n.getTags(),
                formattedContent,
                items,
                n.getCreatedAt(),
                n.getUpdatedAt(),
                n.isFavorite(),
                n.isDeleted(),
                n.getUrgency(),
                n.isCompleted()
        );
    }

    private List<ChecklistItem> parseFromContentOrItems(NoteRequest request) {
        if (request.items() != null && !request.items().isEmpty()) {
            return request.items().stream()
                    .map(d -> new ChecklistItem(d.text().trim(), d.done()))
                    .toList();
        }
        if (request.content() != null && !request.content().isBlank()) {
            List<ChecklistItem> list = new ArrayList<>();
            for (String rawLine : request.content().split("\\r?\\n")) {
                String line = rawLine.trim();
                if (line.isEmpty()) continue;
                boolean done = false;
                if (line.startsWith("[x]") || line.startsWith("[X]")) {
                    done = true;
                    line = line.substring(3).trim();
                } else if (line.startsWith("- [x]") || line.startsWith("- [X]")) {
                    done = true;
                    line = line.substring(5).trim();
                } else if (line.startsWith("[ ]")) {
                    line = line.substring(3).trim();
                } else if (line.startsWith("- [ ]")) {
                    line = line.substring(5).trim();
                } else if (line.startsWith("- ")) {
                    line = line.substring(2).trim();
                }
                if (!line.isEmpty()) {
                    list.add(new ChecklistItem(line, done));
                }
            }
            if (!list.isEmpty()) {
                return list;
            }
        }
        return List.of(new ChecklistItem("Item 1", false));
    }
}
