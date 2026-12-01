package com.noteservice.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Tipo Embutível (@Embeddable) para cada item individual da ChecklistNote.
 * Não possui tabela própria independente; é persistido na tabela 'checklist_items'.
 * =========================================================================
 */
@Embeddable
public class ChecklistItem {

    @Column(name = "item_text", length = 255)
    private String text;

    @Column(name = "item_done")
    private boolean done;

    protected ChecklistItem() {
    }

    public ChecklistItem(String text, boolean done) {
        this.text = text;
        this.done = done;
    }

    public String getText() {
        return text;
    }

    public boolean isDone() {
        return done;
    }
}
