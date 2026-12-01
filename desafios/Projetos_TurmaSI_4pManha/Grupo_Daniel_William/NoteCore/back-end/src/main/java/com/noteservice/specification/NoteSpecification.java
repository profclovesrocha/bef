package com.noteservice.specification;

import com.noteservice.model.*;
import com.noteservice.user.User;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

/**
 * =========================================================================
 * [PESSOA 2 - BACKEND DE RECURSOS]
 * Motor de Especificações JPA (Specification Pattern / Criteria API)
 * =========================================================================
 *
 * Esta classe é de inteira responsabilidade da PESSOA 2.
 *
 * FUNDAMENTOS TÉCNICOS:
 * - O Specification Pattern permite construir predicados condicionais de consulta de forma
 *   componível, dinâmica e fortemente tipada (Type-Safe), eliminando o risco de injeção de SQL
 *   (SQL Injection) e evitando a concatenação manual de cláusulas WHERE em strings estáticas.
 * - Conecta-se diretamente ao NoteRepository através da interface JpaSpecificationExecutor<Note>.
 */
public final class NoteSpecification {

    // Construtor privado para impedir instanciação direta (classe utilitária de métodos estáticos)
    private NoteSpecification() {
    }

    public static Specification<Note> forUser(User user) {
        return (root, cq, cb) -> user != null ? cb.equal(root.get("user"), user) : cb.conjunction();
    }

    public static Specification<Note> notDeleted() {
        return (root, cq, cb) -> cb.isFalse(root.get("deleted"));
    }

    /**
     * [PESSOA 2] MOTOR DE PESQUISA TEXTUAL (SEARCH ENGINE):
     * Constrói uma Specification para busca ampla por palavra-chave em múltiplos eixos da anotação.
     *
     * FUNCIONAMENTO DETALHADO:
     * 1. Se o termo 'query' for vazio ou nulo, retorna cb.conjunction() (equivalente a WHERE 1=1),
     *    ou seja, nenhuma restrição é aplicada.
     * 2. Monta o padrão relacional com caracteres curinga '%termo%' para busca por substring.
     * 3. Aplica LOWER() nas colunas do banco e no termo de entrada para garantir insensibilidade
     *    a maiúsculas/minúsculas (Case-Insensitive).
     * 4. Executa um LEFT JOIN com a coleção de tags ('root.join("tags", JoinType.LEFT)'),
     *    permitindo encontrar notas tanto pelo conteúdo textual direto quanto por suas tags associadas.
     * 5. Une todos os predicados com o operador lógico cb.or(...), garantindo que a nota seja
     *    retornada se o termo for encontrado em: título OU autor OU categoria OU tags.
     * 6. Utiliza cq.distinct(true) para garantir que junções 1:N com tags não gerem notas duplicadas no resultado.
     *
     * @param query Termo textual digitado pelo usuário.
     * @return Specification pronta para execução paginada no repositório.
     */
    public static Specification<Note> search(String query) {
        if (query == null || query.isBlank()) {
            return (root, cq, cb) -> cb.conjunction();
        }

        return (root, cq, cb) -> {
            // Em consultas de paginação, o Spring executa uma query de contagem (COUNT)
            // e uma de dados (SELECT). Só aplicamos distinct na consulta de dados.
            if (!isCountQuery(cq.getResultType())) {
                cq.distinct(true);
            }

            String pattern = "%" + query.trim().toLowerCase() + "%";

            // Predicados relacionais individuais
            Predicate titlePredicate = cb.like(cb.lower(root.get("title")), pattern);
            Predicate authorPredicate = cb.like(cb.lower(root.get("author")), pattern);
            Predicate categoryPredicate = cb.like(cb.lower(root.get("category")), pattern);

            // Junção com a coleção de tags mapeada com @ElementCollection
            Join<Note, String> tagJoin = root.join("tags", JoinType.LEFT);
            Predicate tagPredicate = cb.like(cb.lower(tagJoin), pattern);

            // Combinação por disjunção lógica (OR)
            return cb.or(titlePredicate, authorPredicate, categoryPredicate, tagPredicate);
        };
    }

    /**
     * [PESSOA 2] MOTOR DE FILTRAGEM DINÂMICA MULTI-CRITÉRIO (FILTER ENGINE):
     * Constrói predicados combinados dinamicamente com base apenas nos parâmetros fornecidos.
     *
     * FUNCIONAMENTO DETALHADO:
     * 1. Inicia uma lista vazia de Predicates.
     * 2. Se 'type' for informado (TEXT, MARKDOWN, CHECKLIST), filtra pelo subtipo polimórfico
     *    utilizando 'cb.equal(root.type(), typeToClass(type))', explorando a herança SINGLE_TABLE da Pessoa 1.
     * 3. Se 'category' for informada, adiciona igualdade exata insensível a maiúsculas.
     * 4. Se 'author' for informado, adiciona filtro por correspondência parcial de nome.
     * 5. Se 'tag' for informada, efetua INNER JOIN na tabela 'note_tags' e filtra a tag exata.
     * 6. Concatena todos os filtros ativos com o operador lógico cb.and(...).
     *    Caso nenhum filtro tenha sido preenchido, devolve cb.conjunction() (sem restrições).
     *
     * @param type Tipo de nota (opcional)
     * @param category Nome da categoria (opcional)
     * @param author Nome do autor (opcional)
     * @param tag Nome da tag (opcional)
     * @return Specification combinada para filtragem exata.
     */
    public static Specification<Note> filter(NoteType type, String category, String author, String tag) {
        return (root, cq, cb) -> {
            if (!isCountQuery(cq.getResultType())) {
                cq.distinct(true);
            }

            List<Predicate> predicates = new ArrayList<>();

            // Filtro por tipo polimórfico (herança de entidades da Pessoa 1)
            if (type != null) {
                predicates.add(cb.equal(root.type(), typeToClass(type)));
            }

            // Filtro por categoria (Pessoa 2)
            if (category != null && !category.isBlank()) {
                predicates.add(cb.equal(cb.lower(root.get("category")), category.trim().toLowerCase()));
            }

            // Filtro por autor (Pessoa 2)
            if (author != null && !author.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("author")), "%" + author.trim().toLowerCase() + "%"));
            }

            // Filtro por tag com junção interna restritiva (Pessoa 2)
            if (tag != null && !tag.isBlank()) {
                Join<Note, String> tagJoin = root.join("tags", JoinType.INNER);
                predicates.add(cb.equal(cb.lower(tagJoin), tag.trim().toLowerCase()));
            }

            // Combinação por conjunção lógica (AND) de todos os filtros preenchidos
            return predicates.isEmpty() ? cb.conjunction() : cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * [PESSOA 2] Método Auxiliar de Otimização:
     * Identifica se a query atual é a query de contagem de paginação gerada pelo Spring Data,
     * prevenindo conflitos com funções de agregação em certos dialetos SQL.
     */
    private static boolean isCountQuery(Class<?> resultType) {
        return resultType != null && (Long.class.equals(resultType) || long.class.equals(resultType) || Number.class.isAssignableFrom(resultType));
    }

    /**
     * [PESSOA 2] Mapeia o Enum NoteType para a classe concreta de entidade da Pessoa 1
     * permitindo que o JPA Criteria API filtre os registros pelo discriminador da herança.
     */
    private static Class<? extends Note> typeToClass(NoteType type) {
        return switch (type) {
            case TEXT -> TextNote.class;
            case MARKDOWN -> MarkdownNote.class;
            case CHECKLIST -> ChecklistNote.class;
            case CODE -> CodeNote.class;
        };
    }
}
