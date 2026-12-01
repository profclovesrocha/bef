package com.noteservice.task;

import com.noteservice.exception.BusinessRuleException;
import com.noteservice.exception.NoteNotFoundException;
import com.noteservice.task.dto.TaskRequest;
import com.noteservice.task.dto.TaskResponse;
import com.noteservice.user.User;
import com.noteservice.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TaskService {

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    public TaskService(TaskRepository taskRepository, UserRepository userRepository) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    private User getUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new BusinessRuleException("Usuário não encontrado."));
    }

    private TaskResponse toResponse(Task task) {
        return new TaskResponse(
                task.getId(),
                task.getTitle(),
                task.getRelatedNoteId(),
                task.getDate(),
                task.getStatus(),
                task.getCreatedAt(),
                task.getUpdatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> findAll(Long userId) {
        return taskRepository.findByUserOrderByCreatedAtDesc(getUser(userId))
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public TaskResponse findById(Long id, Long userId) {
        Task task = taskRepository.findByIdAndUser(id, getUser(userId))
                .orElseThrow(() -> new BusinessRuleException("Tarefa não encontrada (" + id + ")"));
        return toResponse(task);
    }

    @Transactional
    public TaskResponse create(TaskRequest request, Long userId) {
        User user = getUser(userId);
        Task task = new Task(
                request.title().trim(),
                request.relatedNoteId(),
                request.date(),
                request.status() != null ? request.status() : "pendente",
                user
        );
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public TaskResponse update(Long id, TaskRequest request, Long userId) {
        Task task = taskRepository.findByIdAndUser(id, getUser(userId))
                .orElseThrow(() -> new BusinessRuleException("Tarefa não encontrada (" + id + ")"));
        if (request.title() != null && !request.title().isBlank()) {
            task.setTitle(request.title().trim());
        }
        if (request.relatedNoteId() != null) {
            task.setRelatedNoteId(request.relatedNoteId());
        }
        if (request.date() != null) {
            task.setDate(request.date());
        }
        if (request.status() != null && !request.status().isBlank()) {
            task.setStatus(request.status());
        }
        return toResponse(taskRepository.save(task));
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Task task = taskRepository.findByIdAndUser(id, getUser(userId))
                .orElseThrow(() -> new BusinessRuleException("Tarefa não encontrada (" + id + ")"));
        taskRepository.delete(task);
    }
}

