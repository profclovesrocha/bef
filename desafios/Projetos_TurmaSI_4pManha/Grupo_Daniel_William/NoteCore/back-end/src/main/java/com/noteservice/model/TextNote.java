package com.noteservice.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.Lob;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Subclasse de anotação de texto simples (TextNote).
 * Mapeada com @DiscriminatorValue("TEXT") na tabela única 'notes'.
 * =========================================================================
 */
@Entity
@DiscriminatorValue("TEXT")
public class TextNote extends Note {

    @Lob
    @Column(name = "text_content")
    private String content;

    @Override
    public NoteType getType() {
        return NoteType.TEXT;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }
}
