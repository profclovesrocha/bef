package com.noteservice.strategy;

import com.noteservice.model.NoteType;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * =========================================================================
 * [PESSOA 1 - BACKEND CORE]
 * Registry / Dispatcher central do Padrão Strategy.
 * =========================================================================
 *
 * Coleta automaticamente via injeção de dependências do Spring todas as
 * implementações de NoteTypeHandler e armazena em um EnumMap indexado por NoteType.
 */
@Component
public class NoteHandlerRegistry {

    private final Map<NoteType, NoteTypeHandler> handlers = new EnumMap<>(NoteType.class);

    public NoteHandlerRegistry(List<NoteTypeHandler> handlerList) {
        handlerList.forEach(h -> handlers.put(h.getType(), h));
    }

    public NoteTypeHandler get(NoteType type) {
        NoteTypeHandler handler = handlers.get(type);
        if (handler == null) {
            throw new IllegalStateException("Nenhum handler registrado para o tipo " + type);
        }
        return handler;
    }
}
