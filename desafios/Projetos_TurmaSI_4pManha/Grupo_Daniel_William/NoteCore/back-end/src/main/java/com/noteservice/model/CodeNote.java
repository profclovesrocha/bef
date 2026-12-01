package com.noteservice.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.Lob;

/**
 * Subclasse de anotação para snippets de código (CodeNote).
 * Mapeada com @DiscriminatorValue("CODE") na tabela única 'notes'.
 */
@Entity
@DiscriminatorValue("CODE")
public class CodeNote extends Note {

    @Lob
    @Column(name = "text_content")
    private String code;

    @Override
    public NoteType getType() {
        return NoteType.CODE;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }
}

