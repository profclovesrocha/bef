package com.noteservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.noteservice.auth.JwtUtil;
import com.noteservice.task.dto.TaskRequest;
import com.noteservice.user.User;
import com.noteservice.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@org.springframework.test.context.ActiveProfiles("test")
@Transactional
public class TaskControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UserRepository userRepository;

    private String token;

    @BeforeEach
    void setUp() {
        User user = userRepository.findByEmailIgnoreCase("taskuser@notecore.com")
                .orElseGet(() -> userRepository.save(new User("Task User", "taskuser@notecore.com", "hash123")));
        token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getName());
    }

    @Test
    @DisplayName("Deve criar e listar tarefas do usuário (POST e GET /api/tasks)")
    void deveCriarEListarTarefas() throws Exception {
        TaskRequest req = new TaskRequest("Finalizar documentação NoteCore", null, "2026-10-25", "pendente");

        String resp = mockMvc.perform(post("/api/tasks")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.title").value("Finalizar documentação NoteCore"))
                .andExpect(jsonPath("$.status").value("pendente"))
                .andReturn().getResponse().getContentAsString();

        Long taskId = objectMapper.readTree(resp).get("id").asLong();

        // Atualizar status
        TaskRequest updateReq = new TaskRequest("Finalizar documentação NoteCore", null, "2026-10-25", "concluida");
        mockMvc.perform(put("/api/tasks/" + taskId)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("concluida"));

        // Listar
        mockMvc.perform(get("/api/tasks")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status").value("concluida"));

        // Deletar
        mockMvc.perform(delete("/api/tasks/" + taskId)
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        // Listar vazio
        mockMvc.perform(get("/api/tasks")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
