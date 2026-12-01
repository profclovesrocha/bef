package com.noteservice.service;

import com.noteservice.model.Note;
import com.noteservice.repository.NoteRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Exclusão definitiva automática das notas que estão na lixeira há mais de N dias
 * (padrão: 30, configurável em notecore.trash.retention-days).
 *
 * Notas que já estavam na lixeira antes desta regra existir não têm data de exclusão:
 * na primeira execução recebem a data atual, e os N dias passam a contar a partir dela.
 */
@Service
public class TrashPurgeService {

    private static final Logger log = LoggerFactory.getLogger(TrashPurgeService.class);

    private final NoteRepository repository;
    private final long retentionDays;

    public TrashPurgeService(NoteRepository repository,
                             @Value("${notecore.trash.retention-days:30}") long retentionDays) {
        this.repository = repository;
        this.retentionDays = retentionDays;
    }

    @Scheduled(initialDelayString = "${notecore.trash.purge-initial-delay-ms:60000}",
               fixedDelayString = "${notecore.trash.purge-interval-ms:3600000}")
    @Transactional
    public void scheduledPurge() {
        int removed = purgeExpired(LocalDateTime.now());
        if (removed > 0) {
            log.info("Lixeira: {} nota(s) excluída(s) definitivamente após {} dias.", removed, retentionDays);
        }
    }

    @Transactional
    public int purgeExpired(LocalDateTime now) {
        List<Note> legacy = repository.findByDeletedTrueAndDeletedAtIsNull();
        if (!legacy.isEmpty()) {
            legacy.forEach(n -> n.setDeletedAt(now));
            repository.saveAll(legacy);
        }
        List<Note> expired = repository.findByDeletedTrueAndDeletedAtBefore(now.minusDays(retentionDays));
        repository.deleteAll(expired);
        return expired.size();
    }
}
