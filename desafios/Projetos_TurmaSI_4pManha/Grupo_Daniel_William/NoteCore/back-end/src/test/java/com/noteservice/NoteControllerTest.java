package com.noteservice;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.noteservice.auth.JwtUtil;
import com.noteservice.dto.ChecklistItemDto;
import com.noteservice.dto.NoteRequest;
import com.noteservice.dto.TagRequest;
import com.noteservice.model.NoteType;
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

import java.util.List;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Testes de Integração de Endpoints REST via MockMvc (NoteController).
 */
@SpringBootTest
@AutoConfigureMockMvc
@org.springframework.test.context.ActiveProfiles("test")
@Transactional
public class NoteControllerTest {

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
        User user = userRepository.findByEmailIgnoreCase("test@notecore.com")
                .orElseGet(() -> userRepository.save(new User("Test User", "test@notecore.com", "hash123")));
        token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getName());
    }

    @Test
    @DisplayName("Deve criar uma anotação com sucesso (POST /api/notes)")
    public void deveCriarUmaAnotacaoComSucesso() throws Exception {
        NoteRequest request = new NoteRequest(
                NoteType.TEXT,
                "Nota de Teste Unificada",
                "Testes",
                "QA Tester",
                List.of("unit", "integration", "rest"),
                "Testando endpoints REST com MockMvc e JUnit 5",
                null
        );

        mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.title").value("Nota de Teste Unificada"))
                .andExpect(jsonPath("$.category").value("Testes"))
                .andExpect(jsonPath("$.author").value("QA Tester"))
                .andExpect(jsonPath("$.tags", hasItems("unit", "integration", "rest")));
    }

    @Test
    @DisplayName("Deve retornar 400 Bad Request ao tentar criar nota com título em branco")
    public void deveValidarCamposObrigatorios() throws Exception {
        NoteRequest invalidRequest = new NoteRequest(
                NoteType.TEXT,
                "", // Título em branco (viola @NotBlank)
                "Geral",
                "Dev",
                List.of("invalid"),
                "Conteúdo",
                null
        );

        mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.messages").isArray());
    }

    @Test
    @DisplayName("Deve listar anotações paginadas (GET /api/notes)")
    public void deveListarTodasAsAnotacoesPaginadas() throws Exception {
        mockMvc.perform(get("/api/notes")
                .header("Authorization", "Bearer " + token)
                .param("page", "0")
                .param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.size").value(5));
    }

    @Test
    @DisplayName("Deve realizar busca textual (GET /api/notes/search)")
    public void deveBuscarAnotacoesPorTermo() throws Exception {
        NoteRequest request = new NoteRequest(
                NoteType.TEXT,
                "Documento sobre Microsserviços",
                "Arquitetura",
                "Engenheiro",
                List.of("feign", "eureka"),
                "Arquitetura de microsserviços distribuídos",
                null
        );

        mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/notes/search")
                .header("Authorization", "Bearer " + token)
                .param("q", "Microsserviços"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.content[0].title", containsString("Microsserviços")));
    }

    @Test
    @DisplayName("Deve filtrar anotações por tag (GET /api/notes/filter)")
    public void deveFiltrarAnotacoesPorTag() throws Exception {
        NoteRequest request = new NoteRequest(
                NoteType.TEXT,
                "Configuração Spring Security",
                "Segurança",
                "Pessoa 2",
                List.of("security", "jwt"),
                "Configurações de JWT e filtros de autenticação",
                null
        );

        mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/notes/filter")
                .header("Authorization", "Bearer " + token)
                .param("tag", "jwt"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.content[0].tags", hasItem("jwt")));
    }

    @Test
    @DisplayName("Deve associar tags a uma nota existente (POST /api/notes/{id}/tags)")
    public void deveAssociarTagsANotaExistente() throws Exception {
        NoteRequest request = new NoteRequest(
                NoteType.TEXT,
                "Nota para Teste de Tags",
                "Geral",
                "Dev",
                List.of("tag1"),
                "Conteúdo",
                null
        );

        String responseContent = mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long noteId = objectMapper.readTree(responseContent).get("id").asLong();

        TagRequest tagRequest = new TagRequest(List.of("tag2", "tag3"));

        mockMvc.perform(post("/api/notes/" + noteId + "/tags")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(tagRequest)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tags", hasItems("tag1", "tag2", "tag3")));
    }

    @Test
    @DisplayName("Deve listar notas ativas e na lixeira em /api/notes/all e isolar entre usuários")
    public void deveListarTodasAsNotasDoUsuarioEIsolarEntreUsuarios() throws Exception {
        // Usuário 1 cria nota
        NoteRequest req1 = new NoteRequest(
                NoteType.TEXT,
                "Título Comum Compartilhado",
                "Trabalho",
                "Dev",
                List.of("u1"),
                "Conteúdo do usuário 1",
                null
        );

        String res1 = mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        Long note1Id = objectMapper.readTree(res1).get("id").asLong();

        // Usuário 2 cria nota com MESMO título (não deve conflitar - isolamento multi-tenant)
        User user2 = userRepository.findByEmailIgnoreCase("user2@notecore.com")
                .orElseGet(() -> userRepository.save(new User("User Two", "user2@notecore.com", "hash456")));
        String token2 = jwtUtil.generateToken(user2.getId(), user2.getEmail(), user2.getName());

        NoteRequest req2 = new NoteRequest(
                NoteType.TEXT,
                "Título Comum Compartilhado",
                "Pessoal",
                "Dev2",
                List.of("u2"),
                "Conteúdo do usuário 2",
                null
        );

        mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token2)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated());

        // Usuário 1 move sua nota para a lixeira (deleted = true)
        NoteRequest req1Trash = new NoteRequest(
                NoteType.TEXT,
                "Título Comum Compartilhado",
                "Trabalho",
                "Dev",
                List.of("u1"),
                "Conteúdo do usuário 1",
                null,
                "media",
                false,
                true
        );

        mockMvc.perform(put("/api/notes/" + note1Id)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req1Trash)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted", is(true)));

        // GET /api/notes/all para Usuário 1 deve incluir a nota excluída logicamente
        mockMvc.perform(get("/api/notes/all")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].deleted", is(true)))
                .andExpect(jsonPath("$[0].title", is("Título Comum Compartilhado")));

        // GET /api/notes/all para Usuário 2 deve conter apenas a nota do Usuário 2 (não-excluída)
        mockMvc.perform(get("/api/notes/all")
                .header("Authorization", "Bearer " + token2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].deleted", is(false)))
                .andExpect(jsonPath("$[0].category", is("Pessoal")));
    }

    @Test
    @DisplayName("Deve criar e editar nota de checklist via API")
    public void deveCriarEEditarNotaChecklistViaApi() throws Exception {
        NoteRequest createReq = new NoteRequest(
                NoteType.CHECKLIST,
                "Checklist de Teste API",
                "Operações",
                "Dev",
                List.of("chk1"),
                null,
                List.of(new ChecklistItemDto("Item 1", false), new ChecklistItemDto("Item 2", true))
        );

        String createRes = mockMvc.perform(post("/api/notes")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andReturn().getResponse().getContentAsString();

        Long noteId = objectMapper.readTree(createRes).get("id").asLong();

        // Edita a nota
        NoteRequest updateReq = new NoteRequest(
                NoteType.CHECKLIST,
                "Checklist de Teste API Atualizado",
                "Operações",
                "Dev",
                List.of("chk1", "chk2"),
                null,
                List.of(new ChecklistItemDto("Item 1 modificado", true))
        );

        mockMvc.perform(put("/api/notes/" + noteId)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title", is("Checklist de Teste API Atualizado")))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].text", is("Item 1 modificado")))
                .andExpect(jsonPath("$.items[0].done", is(true)))
                .andExpect(jsonPath("$.tags", hasItems("chk1", "chk2")));
    }
}
