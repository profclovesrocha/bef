package com.noteservice.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;

import java.util.ArrayList;
import java.util.List;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Subclasse de anotação de checklist/tarefas (ChecklistNote).
 * Mapeada com @DiscriminatorValue("CHECKLIST") na tabela única 'notes'.
 * Contém uma coleção @ElementCollection de ChecklistItem mapeada na tabela 'checklist_items'.
 * =========================================================================
 */
@Entity
@DiscriminatorValue("CHECKLIST")
public class ChecklistNote extends Note {

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "checklist_items", joinColumns = @JoinColumn(name = "note_id"))
    private List<ChecklistItem> items = new ArrayList<>();

    @Override
    public NoteType getType() {
        return NoteType.CHECKLIST;
    }

    public List<ChecklistItem> getItems() {
        return items;
    }

    public void replaceItems(List<ChecklistItem> newItems) {
        this.items.clear();
        this.items.addAll(newItems);
    }
}
