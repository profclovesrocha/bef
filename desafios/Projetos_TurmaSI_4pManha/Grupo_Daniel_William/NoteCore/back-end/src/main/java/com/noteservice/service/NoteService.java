package com.noteservice.service;

import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.NoteResponse;
import com.noteservice.exception.BusinessRuleException;
import com.noteservice.exception.NoteNotFoundException;
import com.noteservice.model.Note;
import com.noteservice.model.NoteType;
import com.noteservice.repository.NoteRepository;
import com.noteservice.specification.NoteSpecification;
import com.noteservice.strategy.NoteHandlerRegistry;
import com.noteservice.strategy.NoteTypeHandler;
import com.noteservice.user.User;
import com.noteservice.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class NoteService {

    private final NoteRepository repository;
    private final NoteHandlerRegistry registry;
    private final UserRepository userRepository;

    public NoteService(NoteRepository repository, NoteHandlerRegistry registry, UserRepository userRepository) {
        this.repository = repository;
        this.registry = registry;
        this.userRepository = userRepository;
    }

    private User getUser(Long userId) {
        if (userId == null) {
            return userRepository.findByEmailIgnoreCase("dev@notecore.com")
                    .orElseGet(() -> userRepository.save(new User("Dev User", "dev@notecore.com", "dummyhash")));
        }
        return userRepository.findById(userId)
                .orElseThrow(() -> new BusinessRuleException("Usuário não encontrado."));
    }

    private Note findNoteScoped(Long id, Long userId) {
        if (userId == null) {
            return repository.findById(id).orElseThrow(() -> new NoteNotFoundException(id));
        }
        return repository.findByIdAndUser(id, getUser(userId))
                .orElseThrow(() -> new NoteNotFoundException(id));
    }

    @Transactional
    public NoteResponse create(NoteRequest request, Long userId) {
        NoteTypeHandler handler = registry.get(request.type());
        handler.validate(request);

        String title = request.title().trim();
        User user = getUser(userId);
        if (userId != null) {
            if (repository.existsByTitleIgnoreCaseAndUser(title, user)) {
                throw new BusinessRuleException("Já existe uma nota com o título '" + title + "'");
            }
        } else {
            if (repository.existsByTitleIgnoreCase(title)) {
                throw new BusinessRuleException("Já existe uma nota com o título '" + title + "'");
            }
        }

        Note note = handler.create(request);
        note.setTitle(title);
        note.setCategory(request.category() != null ? request.category().trim() : null);
        String author = (request.author() != null && !request.author().isBlank())
                ? request.author().trim()
                : (user != null ? user.getName() : null);
        note.setAuthor(author);
        note.setUrgency(request.urgency() != null ? request.urgency() : "media");
        note.setFavorite(Boolean.TRUE.equals(request.favorite()));
        note.setDeleted(Boolean.TRUE.equals(request.deleted()));
        note.setCompleted(Boolean.TRUE.equals(request.completed()));
        note.setUser(user);

        if (request.tags() != null) {
            note.setTags(sanitizeTags(request.tags()));
        }

        return handler.toResponse(repository.saveAndFlush(note));
    }

    @Transactional
    public NoteResponse create(NoteRequest request) {
        return create(request, null);
    }

    @Transactional(readOnly = true)
    public List<NoteResponse> findAll(Long userId) {
        List<Note> notes = (userId == null)
                ? repository.findAll()
                : repository.findByUser(getUser(userId));
        return notes.stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<NoteResponse> findAll() {
        return findAll((Long) null);
    }

    @Transactional(readOnly = true)
    public NoteResponse findById(Long id, Long userId) {
        return toResponse(findNoteScoped(id, userId));
    }

    @Transactional(readOnly = true)
    public NoteResponse findById(Long id) {
        return findById(id, null);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> findAll(Pageable pageable, Long userId) {
        Page<Note> page = (userId == null)
                ? repository.findByDeletedFalse(pageable)
                : repository.findByUserAndDeletedFalse(getUser(userId), pageable);
        return page.map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> findAll(Pageable pageable) {
        return findAll(pageable, null);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> search(String query, Pageable pageable, Long userId) {
        Specification<Note> spec = Specification.where(userId == null ? null : NoteSpecification.forUser(getUser(userId)))
                .and(NoteSpecification.notDeleted())
                .and(NoteSpecification.search(query));
        return repository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> search(String query, Pageable pageable) {
        return search(query, pageable, null);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> filter(NoteType type, String category, String author, String tag, Pageable pageable, Long userId) {
        Specification<Note> spec = Specification.where(userId == null ? null : NoteSpecification.forUser(getUser(userId)))
                .and(NoteSpecification.notDeleted())
                .and(NoteSpecification.filter(type, category, author, tag));
        return repository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<NoteResponse> filter(NoteType type, String category, String author, String tag, Pageable pageable) {
        return filter(type, category, author, tag, pageable, null);
    }

    @Transactional
    public NoteResponse update(Long id, NoteRequest request, Long userId) {
        Note note = findNoteScoped(id, userId);

        if (note.getType() != request.type()) {
            throw new BusinessRuleException("O tipo da nota não pode ser alterado (" + note.getType() + ")");
        }

        NoteTypeHandler handler = registry.get(note.getType());
        handler.validate(request);

        String title = request.title().trim();
        if (userId != null && note.getUser() != null) {
            if (repository.existsByTitleIgnoreCaseAndIdNotAndUser(title, id, note.getUser())) {
                throw new BusinessRuleException("Já existe uma nota com o título '" + title + "'");
            }
        } else {
            if (repository.existsByTitleIgnoreCaseAndIdNot(title, id)) {
                throw new BusinessRuleException("Já existe uma nota com o título '" + title + "'");
            }
        }

        handler.update(note, request);
        note.setTitle(title);
        note.setCategory(request.category() != null ? request.category().trim() : null);
        String author = (request.author() != null && !request.author().isBlank())
                ? request.author().trim()
                : (note.getAuthor() != null ? note.getAuthor() : (userId != null && note.getUser() != null ? note.getUser().getName() : null));
        note.setAuthor(author);

        if (request.urgency() != null) note.setUrgency(request.urgency());
        if (request.favorite() != null) note.setFavorite(request.favorite());
        if (request.deleted() != null) note.setDeleted(request.deleted());
        if (request.completed() != null) note.setCompleted(request.completed());

        if (request.tags() != null) {
            note.setTags(sanitizeTags(request.tags()));
        }

        return handler.toResponse(repository.saveAndFlush(note));
    }

    @Transactional
    public NoteResponse update(Long id, NoteRequest request) {
        return update(id, request, null);
    }

    @Transactional
    public NoteResponse addTags(Long id, Collection<String> tags, Long userId) {
        Note note = findNoteScoped(id, userId);
        if (tags != null) tags.forEach(note::addTag);
        return toResponse(repository.save(note));
    }

    @Transactional
    public NoteResponse addTags(Long id, Collection<String> tags) {
        return addTags(id, tags, null);
    }

    @Transactional
    public NoteResponse removeTag(Long id, String tag, Long userId) {
        Note note = findNoteScoped(id, userId);
        note.removeTag(tag);
        return toResponse(repository.save(note));
    }

    @Transactional
    public NoteResponse removeTag(Long id, String tag) {
        return removeTag(id, tag, null);
    }

    @Transactional(readOnly = true)
    public List<String> findAllTags(Long userId) {
        if (userId == null) {
            return repository.findAllDistinctTags();
        }
        return repository.findAllDistinctTagsByUser(getUser(userId));
    }

    @Transactional(readOnly = true)
    public List<String> findAllTags() {
        return repository.findAllDistinctTags();
    }

    @Transactional(readOnly = true)
    public List<String> findAllCategories(Long userId) {
        if (userId == null) {
            return repository.findAllDistinctCategories();
        }
        return repository.findAllDistinctCategoriesByUser(getUser(userId));
    }

    @Transactional(readOnly = true)
    public List<String> findAllCategories() {
        return repository.findAllDistinctCategories();
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Note note = findNoteScoped(id, userId);
        repository.delete(note);
    }

    @Transactional
    public void delete(Long id) {
        delete(id, null);
    }

    private NoteResponse toResponse(Note note) {
        return registry.get(note.getType()).toResponse(note);
    }

    private Set<String> sanitizeTags(Collection<String> rawTags) {
        Set<String> clean = new LinkedHashSet<>();
        for (String tag : rawTags) {
            if (tag != null && !tag.isBlank()) {
                clean.add(tag.trim().toLowerCase());
            }
        }
        return clean;
    }
}
