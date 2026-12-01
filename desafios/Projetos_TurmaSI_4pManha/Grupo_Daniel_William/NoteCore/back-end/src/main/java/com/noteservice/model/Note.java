package com.noteservice.model;

import jakarta.persistence.*;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Entidade Base Abstrata para o sistema de anotações NoteCore.
 *
 * DEMARCAÇÃO DE RESPONSABILIDADES:
 * - [PESSOA 1 - BACKEND CORE]: Estrutura base da entidade, herança polimórfica (SINGLE_TABLE),
 *   identificador, título, controle de ciclo de vida temporal (createdAt, updatedAt) e tipo da nota.
 * - [PESSOA 2 - BACKEND DE RECURSOS]: Atributos contextuais e taxonômicos (categoria, autor),
 *   mapeamento da coleção relacional de tags (Set<String>) e métodos auxiliares de manipulação de tags.
 */
@Entity
@Table(name = "notes")
// =========================================================================
// [PESSOA 1 - BACKEND CORE]
// Configuração de Herança Polimórfica: Todas as subclasses (TextNote, MarkdownNote,
// ChecklistNote) compartilham esta tabela física única ('notes').
// A coluna discriminadora 'note_type' diferencia o tipo de cada registro.
// =========================================================================
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "note_type")
public abstract class Note {

    // =========================================================================
    // [PESSOA 1 - BACKEND CORE] Atributos Fundamentais do Domínio
    // =========================================================================

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String title;

    // =========================================================================
    // [PESSOA 2 - BACKEND DE RECURSOS] Atributos de Contexto, Taxonomia e Autoria
    // =========================================================================

    /**
     * [PESSOA 2] Categoria da Anotação:
     * Representa a taxonomia vertical (hierárquica clássica) para organização das notas.
     * Exemplo: 'Backend', 'Acadêmico', 'Pessoal'.
     */
    @Column(length = 50)
    private String category;

    /**
     * [PESSOA 2] Autor da Anotação:
     * Identifica o criador ou responsável pelo conteúdo, viabilizando filtros por autoria.
     */
    @Column(length = 100)
    private String author;

    @Column(nullable = false)
    private boolean favorite = false;

    @Column(nullable = false)
    private boolean deleted = false;

    /**
     * Conclusão da nota inteira (independente de tarefas e de itens de checklist).
     */
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean completed = false;

    /**
     * Momento em que a nota foi enviada para a lixeira (base da exclusão automática após N dias).
     */
    @Column
    private LocalDateTime deletedAt;

    @Column(length = 10)
    private String urgency = "media";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private com.noteservice.user.User user;

    /**
     * [PESSOA 2] Coleção de Tags da Anotação:
     * - @ElementCollection: Mapeia uma coleção de tipos básicos (String) sem necessidade de criar
     *   uma classe de entidade formal separada para Tag.
     * - @CollectionTable: Define a tabela relacional secundária ('note_tags') e a chave estrangeira
     *   ('note_id' que aponta para 'notes.id').
     * - FetchType.EAGER: Carrega as tags conjuntamente com a nota para exibição imediata nos cards.
     * - Set<String> (LinkedHashSet): Por Primeiros Princípios, uma nota não deve ter tags repetidas.
     *   Além disso, o uso de Set evita o erro 'MultipleBagFetchException' do Hibernate quando combinado
     *   com a lista de itens da ChecklistNote.
     */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "note_tags", joinColumns = @JoinColumn(name = "note_id"))
    @Column(name = "tag", length = 50)
    private Set<String> tags = new LinkedHashSet<>();

    // =========================================================================
    // [PESSOA 1 - BACKEND CORE] Ciclo de Vida Temporal e Tipo Abstrato
    // =========================================================================

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    /**
     * [PESSOA 1] Método Abstrato de Tipo:
     * Obriga cada subclasse concreta a reportar seu NoteType (TEXT, MARKDOWN, CHECKLIST).
     */
    public abstract NoteType getType();

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    // =========================================================================
    // Getters e Setters: Pessoa 1 (Core)
    // =========================================================================

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    // =========================================================================
    // Getters, Setters e Métodos Auxiliares: Pessoa 2 (Recursos / Tags)
    // =========================================================================

    /**
     * [PESSOA 2] Retorna a categoria da nota.
     */
    public String getCategory() {
        return category;
    }

    /**
     * [PESSOA 2] Atualiza a categoria da nota.
     */
    public void setCategory(String category) {
        this.category = category;
    }

    /**
     * [PESSOA 2] Retorna o autor da nota.
     */
    public String getAuthor() {
        return author;
    }

    /**
     * [PESSOA 2] Atualiza o autor da nota.
     */
    public void setAuthor(String author) {
        this.author = author;
    }

    /**
     * [PESSOA 2] Retorna o conjunto de tags associadas.
     */
    public Set<String> getTags() {
        return tags;
    }

    /**
     * [PESSOA 2] Define ou substitui a coleção de tags, garantindo inicialização não-nula.
     */
    public void setTags(Set<String> tags) {
        if (this.tags == null) {
            this.tags = new LinkedHashSet<>();
        } else {
            this.tags.clear();
        }
        if (tags != null) {
            this.tags.addAll(tags);
        }
    }

    /**
     * [PESSOA 2] Adiciona uma tag individualmente à anotação.
     * Sanitização automática: remove espaços ('trim') e converte para minúsculas ('toLowerCase')
     * para padronizar buscas e evitar duplicidade sintática (ex: 'Java' vs 'java').
     */
    public void addTag(String tag) {
        if (tag != null && !tag.isBlank()) {
            this.tags.add(tag.trim().toLowerCase());
        }
    }

    /**
     * [PESSOA 2] Remove uma tag individualmente da anotação.
     */
    public void removeTag(String tag) {
        if (tag != null) {
            this.tags.remove(tag.trim().toLowerCase());
        }
    }

    public boolean isFavorite() { return favorite; }
    public void setFavorite(boolean favorite) { this.favorite = favorite; }
    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) {
        if (deleted && !this.deleted) {
            this.deletedAt = LocalDateTime.now();
        } else if (!deleted) {
            this.deletedAt = null;
        }
        this.deleted = deleted;
    }
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
    public LocalDateTime getDeletedAt() { return deletedAt; }
    public void setDeletedAt(LocalDateTime deletedAt) { this.deletedAt = deletedAt; }
    public String getUrgency() { return urgency; }
    public void setUrgency(String urgency) { this.urgency = urgency; }
    public com.noteservice.user.User getUser() { return user; }
    public void setUser(com.noteservice.user.User user) { this.user = user; }
}
