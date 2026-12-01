package com.noteservice.config;

import com.noteservice.dto.ChecklistItemDto;
import com.noteservice.dto.NoteRequest;
import com.noteservice.model.NoteType;
import com.noteservice.service.NoteService;
import com.noteservice.task.Task;
import com.noteservice.task.TaskRepository;
import com.noteservice.user.User;
import com.noteservice.user.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.util.List;

@Configuration
@Profile("!test")
public class DataInitializer {

    @Bean
    public CommandLineRunner initDefaultData(UserRepository userRepository,
                                             PasswordEncoder passwordEncoder,
                                             NoteService noteService,
                                             TaskRepository taskRepository) {
        return args -> {
            String defaultEmail = "ana.moura@notecore.com";
            if (!userRepository.existsByEmailIgnoreCase(defaultEmail)) {
                User ana = userRepository.save(new User(
                        "Ana Moura",
                        defaultEmail,
                        passwordEncoder.encode("notecore123")
                ));

                // 1. Nota de Boas-vindas (TEXT)
                noteService.create(new NoteRequest(
                        NoteType.TEXT,
                        "Bem-vindo ao NoteCore!",
                        "Tecnologia",
                        "Equipe NoteCore",
                        List.of("bem-vindo", "notecore", "início"),
                        "O NoteCore agora está totalmente integrado com Spring Boot 3, persistência em banco de dados e autenticação segura via JWT. Todas as suas anotações e tarefas são sincronizadas e salvas no servidor.",
                        null,
                        "alta",
                        true,
                        false
                ), ana.getId());

                // 2. Nota com Markdown (MARKDOWN)
                noteService.create(new NoteRequest(
                        NoteType.MARKDOWN,
                        "Guia de Markdown e Recursos",
                        "Estratégia",
                        "Ana Moura",
                        List.of("markdown", "guia", "documentação"),
                        "# Recursos NoteCore\n\n- **Tipos Polimórficos**: Texto, Markdown e Checklist.\n- **Filtros e Pesquisas**: Busca textual por substring, categoria e tags.\n- **Segurança**: Criptografia BCrypt e tokens JWT com validade configurável.",
                        null,
                        "media",
                        true,
                        false
                ), ana.getId());

                // 3. Nota Checklist (CHECKLIST)
                var checklistNote = noteService.create(new NoteRequest(
                        NoteType.CHECKLIST,
                        "Sprint de Entrega NoteCore",
                        "Operações",
                        "Equipe Dev",
                        List.of("sprint", "checklist", "prod"),
                        null,
                        List.of(
                                new ChecklistItemDto("Unificação dos repositórios front, back e db", true),
                                new ChecklistItemDto("Implementação de segurança e isolamento multi-tenant", true),
                                new ChecklistItemDto("Testes unitários e de integração 100% aprovados", true),
                                new ChecklistItemDto("Documentação completa no README.md", true)
                        ),
                        "baixa",
                        false,
                        false
                ), ana.getId());

                // 4. Nota de Snippet de Código (CODE)
                noteService.create(new NoteRequest(
                        NoteType.CODE,
                        "Script de Inicialização Docker",
                        "Tecnologia",
                        "DevOps Team",
                        List.of("docker", "devops", "bash"),
                        "#!/bin/bash\n# Inicia os contêineres do NoteCore\necho 'Iniciando NoteCore...'\ndocker-compose up -d --build\necho 'Serviços ativos na porta 8080!'",
                        null,
                        "media",
                        false,
                        false
                ), ana.getId());

                // Tarefas associadas à conta
                String today = LocalDate.now().toString();
                taskRepository.save(new Task("Validar endpoints REST da API", checklistNote.id(), today, "concluida", ana));
                taskRepository.save(new Task("Realizar testes de interface e responsividade", checklistNote.id(), today, "concluida", ana));
                taskRepository.save(new Task("Revisar documentação e empacotamento final", checklistNote.id(), today, "andamento", ana));
            }
        };
    }
}
