package com.noteservice.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.Lob;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Subclasse de anotação formatada em Markdown (MarkdownNote).
 * Mapeada com @DiscriminatorValue("MARKDOWN") na tabela única 'notes'.
 * =========================================================================
 */
@Entity
@DiscriminatorValue("MARKDOWN")
public class MarkdownNote extends Note {

    @Lob
    @Column(name = "markdown_content")
    private String markdown;

    @Override
    public NoteType getType() {
        return NoteType.MARKDOWN;
    }

    public String getMarkdown() {
        return markdown;
    }

    public void setMarkdown(String markdown) {
        this.markdown = markdown;
    }
}
