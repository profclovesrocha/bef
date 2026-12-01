package com.noteservice.task;

import com.noteservice.task.dto.TaskRequest;
import com.noteservice.task.dto.TaskResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "*")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    private Long userId(Authentication auth) {
        if (auth == null || auth.getPrincipal() == null) {
            return null;
        }
        if (auth.getPrincipal() instanceof Long l) {
            return l;
        }
        if (auth.getPrincipal() instanceof Number n) {
            return n.longValue();
        }
        return null;
    }

    @GetMapping
    public ResponseEntity<List<TaskResponse>> findAll(Authentication auth) {
        return ResponseEntity.ok(taskService.findAll(userId(auth)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TaskResponse> findById(@PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(taskService.findById(id, userId(auth)));
    }

    @PostMapping
    public ResponseEntity<TaskResponse> create(@Valid @RequestBody TaskRequest request, Authentication auth) {
        TaskResponse created = taskService.create(request, userId(auth));
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TaskResponse> update(@PathVariable Long id, @RequestBody TaskRequest request, Authentication auth) {
        return ResponseEntity.ok(taskService.update(id, request, userId(auth)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication auth) {
        taskService.delete(id, userId(auth));
        return ResponseEntity.noContent().build();
    }
}
