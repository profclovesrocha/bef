package com.noteservice;

import com.noteservice.dto.ChecklistItemDto;
import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.BusinessRuleException;
import com.noteservice.exception.NoteNotFoundException;
import com.noteservice.model.NoteType;
import com.noteservice.repository.NoteRepository;
import com.noteservice.service.NoteService;
import com.noteservice.service.TrashPurgeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Testes de Integração da Camada de Serviço (NoteService).
 *
 * DEMARCAÇÃO DE RESPONSABILIDADES:
 * - [PESSOA 1 - BACKEND CORE]: Testes de criação por tipo polimórfico (TEXT, CHECKLIST, MARKDOWN),
 *   regras de validação de duplicidade de título e exceções de negócio (BusinessRuleException, NoteNotFoundException).
 * - [PESSOA 2 - BACKEND DE RECURSOS]: Testes de busca textual paginada (search), filtragem dinâmica (filter),
 *   manipulação de tags (adição/remoção) e catálogo de tags distintas.
 */
@SpringBootTest
@org.springframework.test.context.ActiveProfiles("test")
@Transactional
public class NoteServiceTest {

    @Autowired
    private NoteService noteService;

    @Autowired
    private NoteRepository noteRepository;

    @Autowired
    private TrashPurgeService trashPurgeService;

    private NoteRequest textNoteRequest;
    private NoteRequest markdownNoteRequest;
    private NoteRequest checklistNoteRequest;

    @BeforeEach
    void setUp() {
        textNoteRequest = new NoteRequest(
                NoteType.TEXT,
                "Anotação de Teste 1",
                "Backend",
                "Pessoa 2",
                List.of("java", "spring"),
                "Conteúdo da anotação em texto puro",
                null
        );

        markdownNoteRequest = new NoteRequest(
                NoteType.MARKDOWN,
                "Guia de Markdown",
                "Documentação",
                "Pessoa 1",
                List.of("markdown", "docs"),
                "# Título Principal\n\nTexto em negrito e lista.",
                null
        );

        checklistNoteRequest = new NoteRequest(
                NoteType.CHECKLIST,
                "Tarefas do Sprint",
                "Planejamento",
                "Equipe",
                List.of("scrum", "sprint"),
                null,
                List.of(
                        new ChecklistItemDto("Criar controllers", true),
                        new ChecklistItemDto("Implementar paginação", false)
                )
        );
    }

    // =========================================================================
    // [PESSOA 1 - BACKEND CORE] Testes de Domínio e Polimorfismo
    // =========================================================================

    @Test
    @DisplayName("[PESSOA 1 + 2] Deve criar uma nota de texto puro com tags, autor e categoria")
    void deveCriarNotaTextoComSucesso() {
        NoteResponse response = noteService.create(textNoteRequest);

        assertNotNull(response.id());
        assertEquals("Anotação de Teste 1", response.title());
        assertEquals(NoteType.TEXT, response.type());
        assertEquals("Backend", response.category());
        assertEquals("Pessoa 2", response.author());
        assertTrue(response.tags().contains("java"));
        assertTrue(response.tags().contains("spring"));
        assertEquals("Conteúdo da anotação em texto puro", response.content());
        assertNotNull(response.createdAt());
    }

    @Test
    @DisplayName("[PESSOA 1] Deve criar nota de checklist com itens e tags")
    void deveCriarNotaChecklistComSucesso() {
        NoteResponse response = noteService.create(checklistNoteRequest);

        assertNotNull(response.id());
        assertEquals(NoteType.CHECKLIST, response.type());
        assertEquals(2, response.items().size());
        assertTrue(response.items().get(0).done());
        assertFalse(response.items().get(1).done());
    }

    @Test
    @DisplayName("[PESSOA 1] Deve criar nota de código (CodeNote) com sucesso")
    void deveCriarNotaCodigoComSucesso() {
        NoteRequest codeRequest = new NoteRequest(
                NoteType.CODE,
                "Exemplo de Código Java",
                "Backend",
                "Dev",
                List.of("java", "snippet"),
                "public class Hello { public static void main(String[] args) { System.out.println(\"NoteCore\"); } }",
                null
        );
        NoteResponse response = noteService.create(codeRequest);

        assertNotNull(response.id());
        assertEquals(NoteType.CODE, response.type());
        assertTrue(response.content().contains("System.out.println"));
    }

    @Test
    @DisplayName("[PESSOA 1] Não deve permitir título duplicado ao criar")
    void naoDevePermitirTituloDuplicado() {
        noteService.create(textNoteRequest);

        assertThrows(BusinessRuleException.class, () -> {
            noteService.create(textNoteRequest);
        });
    }

    @Test
    @DisplayName("[PESSOA 1] Deve falhar ao buscar ID inexistente")
    void deveFalharAoBuscarIdInexistente() {
        assertThrows(NoteNotFoundException.class, () -> {
            noteService.findById(999999L);
        });
    }

    @Test
    @DisplayName("Deve atualizar nota de texto com sucesso")
    void deveAtualizarNotaTextoComSucesso() {
        NoteResponse created = noteService.create(textNoteRequest);

        NoteRequest updateReq = new NoteRequest(
                NoteType.TEXT,
                "Título Atualizado",
                "Frontend",
                "Pessoa Atualizada",
                List.of("react", "vue"),
                "Novo conteúdo atualizado",
                null,
                "alta",
                true,
                false
        );

        NoteResponse updated = noteService.update(created.id(), updateReq);

        assertEquals("Título Atualizado", updated.title());
        assertEquals("Frontend", updated.category());
        assertEquals("Pessoa Atualizada", updated.author());
        assertEquals("Novo conteúdo atualizado", updated.content());
        assertEquals("alta", updated.urgency());
        assertTrue(updated.favorite());
        assertEquals(2, updated.tags().size());
        assertTrue(updated.tags().contains("react"));
        assertTrue(updated.tags().contains("vue"));
    }

    @Test
    @DisplayName("Deve atualizar nota de checklist com sucesso")
    void deveAtualizarNotaChecklistComSucesso() {
        NoteResponse created = noteService.create(checklistNoteRequest);

        NoteRequest updateReq = new NoteRequest(
                NoteType.CHECKLIST,
                "Tarefas Atualizadas",
                "Planejamento",
                "Equipe",
                List.of("scrum"),
                null,
                List.of(
                        new ChecklistItemDto("Item 1 alterado", false),
                        new ChecklistItemDto("Item 2 alterado", true),
                        new ChecklistItemDto("Item 3 novo", false)
                )
        );

        NoteResponse updated = noteService.update(created.id(), updateReq);

        assertEquals("Tarefas Atualizadas", updated.title());
        assertEquals(3, updated.items().size());
        assertEquals("Item 1 alterado", updated.items().get(0).text());
        assertFalse(updated.items().get(0).done());
        assertTrue(updated.items().get(1).done());
    }

    // =========================================================================
    // [PESSOA 2 - BACKEND DE RECURSOS] Testes de Busca, Filtros, Paginação e Tags
    // =========================================================================

    /**
     * [PESSOA 2] Valida o motor de pesquisa textual insensível a maiúsculas (Search Engine).
     */
    @Test
    @DisplayName("[PESSOA 2] Deve buscar notas por termo chave (Search)")
    void deveBuscarNotasPorTermoChave() {
        noteService.create(textNoteRequest);
        noteService.create(markdownNoteRequest);

        Page<NoteResponse> result = noteService.search("markdown", PageRequest.of(0, 10));

        assertFalse(result.isEmpty());
        assertEquals(1, result.getTotalElements());
        assertEquals("Guia de Markdown", result.getContent().get(0).title());
    }

    /**
     * [PESSOA 2] Valida o motor de filtragem dinâmica combinada (Filter Engine).
     */
    @Test
    @DisplayName("[PESSOA 2] Deve filtrar notas por tipo e tag combinados (Filter)")
    void deveFiltrarNotasPorTipoETag() {
        noteService.create(textNoteRequest);
        noteService.create(checklistNoteRequest);

        Page<NoteResponse> result = noteService.filter(NoteType.CHECKLIST, null, null, "scrum", PageRequest.of(0, 10));

        assertEquals(1, result.getTotalElements());
        assertEquals("Tarefas do Sprint", result.getContent().get(0).title());
    }

    /**
     * [PESSOA 2] Valida o gerenciamento granular de associação e desassociação de tags.
     */
    @Test
    @DisplayName("[PESSOA 2] Deve adicionar e remover tags de uma nota existente")
    void deveAdicionarERemoverTags() {
        NoteResponse created = noteService.create(textNoteRequest);

        NoteResponse updatedWithTag = noteService.addTags(created.id(), List.of("microservices", "jpa"));
        assertTrue(updatedWithTag.tags().contains("microservices"));
        assertTrue(updatedWithTag.tags().contains("jpa"));

        NoteResponse afterRemoval = noteService.removeTag(created.id(), "microservices");
        assertFalse(afterRemoval.tags().contains("microservices"));
        assertTrue(afterRemoval.tags().contains("jpa"));
    }

    /**
     * [PESSOA 2] Valida a extração de catálogo unificado de tags distintas do sistema.
     */
    @Test
    @DisplayName("[PESSOA 2] Deve listar todas as tags distintas do sistema")
    void deveListarTodasAsTagsDistintas() {
        noteService.create(textNoteRequest);
        noteService.create(markdownNoteRequest);

        List<String> tags = noteService.findAllTags();
        assertTrue(tags.contains("java"));
        assertTrue(tags.contains("spring"));
        assertTrue(tags.contains("markdown"));
        assertTrue(tags.contains("docs"));
    }

    @Test
    @DisplayName("Deve marcar a nota como concluída e preservar o estado em atualizações sem o campo")
    void deveMarcarNotaComoConcluida() {
        NoteResponse created = noteService.create(textNoteRequest);
        assertFalse(created.completed());

        NoteRequest complete = new NoteRequest(NoteType.TEXT, "Anotação de Teste 1", "Backend", "Pessoa 2",
                List.of("java"), "Conteúdo da anotação em texto puro", null, "media", false, false, true);
        assertTrue(noteService.update(created.id(), complete).completed());

        NoteRequest withoutField = new NoteRequest(NoteType.TEXT, "Anotação de Teste 1", "Backend", "Pessoa 2",
                List.of("java"), "Conteúdo editado", null);
        NoteResponse edited = noteService.update(created.id(), withoutField);
        assertTrue(edited.completed());

        NoteRequest undo = new NoteRequest(NoteType.TEXT, "Anotação de Teste 1", "Backend", "Pessoa 2",
                List.of("java"), "Conteúdo editado", null, "media", false, false, false);
        assertFalse(noteService.update(created.id(), undo).completed());
    }

    @Test
    @DisplayName("Deve excluir definitivamente apenas notas na lixeira há mais de 30 dias")
    void deveExcluirNotasDaLixeiraAposTrintaDias() {
        NoteResponse old = noteService.create(textNoteRequest);
        NoteResponse recent = noteService.create(markdownNoteRequest);
        NoteResponse active = noteService.create(checklistNoteRequest);

        noteService.update(old.id(), new NoteRequest(NoteType.TEXT, "Anotação de Teste 1", "Backend", "Pessoa 2",
                List.of("java"), "Conteúdo da anotação em texto puro", null, "media", false, true, null));
        noteService.update(recent.id(), new NoteRequest(NoteType.MARKDOWN, "Guia de Markdown", "Documentação", "Pessoa 1",
                List.of("markdown"), "# Guia", null, "media", false, true, null));

        noteRepository.findById(old.id()).orElseThrow().setDeletedAt(LocalDateTime.now().minusDays(31));
        noteRepository.findById(recent.id()).orElseThrow().setDeletedAt(LocalDateTime.now().minusDays(29));
        noteRepository.flush();

        int removed = trashPurgeService.purgeExpired(LocalDateTime.now());

        assertEquals(1, removed);
        assertThrows(NoteNotFoundException.class, () -> noteService.findById(old.id()));
        assertNotNull(noteService.findById(recent.id()));
        assertNotNull(noteService.findById(active.id()));
    }
}
