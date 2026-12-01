package com.noteservice.exception;

public class NoteNotFoundException extends RuntimeException {

    public NoteNotFoundException(Long id) {
        super("Nota não encontrada: id " + id);
    }
}
