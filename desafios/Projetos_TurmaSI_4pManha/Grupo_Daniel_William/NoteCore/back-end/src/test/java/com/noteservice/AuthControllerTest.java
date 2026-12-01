package com.noteservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.noteservice.auth.dto.LoginRequest;
import com.noteservice.auth.dto.SignupRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@org.springframework.test.context.ActiveProfiles("test")
@Transactional
public class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("Deve registrar um novo usuário com sucesso (POST /api/auth/register)")
    void deveRegistrarUsuarioComSucesso() throws Exception {
        SignupRequest request = new SignupRequest("Carlos Silva", "carlos@notecore.com", "senhaSegura123");

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.email").value("carlos@notecore.com"))
                .andExpect(jsonPath("$.name").value("Carlos Silva"));
    }

    @Test
    @DisplayName("Deve falhar ao tentar registrar com e-mail duplicado")
    void deveFalharEmailDuplicado() throws Exception {
        SignupRequest request = new SignupRequest("Carlos Silva", "carlos@notecore.com", "senhaSegura123");

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("Já existe uma conta")));
    }

    @Test
    @DisplayName("Deve realizar login com credenciais corretas (POST /api/auth/login)")
    void deveFazerLoginComSucesso() throws Exception {
        SignupRequest signup = new SignupRequest("Beatriz Lima", "beatriz@notecore.com", "senha123456");
        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(signup)))
                .andExpect(status().isOk());

        LoginRequest login = new LoginRequest("beatriz@notecore.com", "senha123456");
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andExpect(jsonPath("$.email").value("beatriz@notecore.com"))
                .andExpect(jsonPath("$.name").value("Beatriz Lima"));
    }

    @Test
    @DisplayName("Deve falhar ao tentar login com senha incorreta")
    void deveFalharLoginSenhaIncorreta() throws Exception {
        SignupRequest signup = new SignupRequest("Beatriz Lima", "beatriz2@notecore.com", "senha123456");
        mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(signup)))
                .andExpect(status().isOk());

        LoginRequest login = new LoginRequest("beatriz2@notecore.com", "senhaErrada");
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(login)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("inválidos")));
    }
}
