package com.noteservice.repository;

import com.noteservice.model.Note;
import com.noteservice.user.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long>, JpaSpecificationExecutor<Note> {

    boolean existsByTitleIgnoreCase(String title);
    boolean existsByTitleIgnoreCaseAndIdNot(String title, Long id);
    boolean existsByTitleIgnoreCaseAndUser(String title, User user);
    boolean existsByTitleIgnoreCaseAndIdNotAndUser(String title, Long id, User user);

    List<Note> findByUser(User user);
    Page<Note> findByUserAndDeletedFalse(User user, Pageable pageable);
    List<Note> findByUserAndDeletedFalse(User user);
    List<Note> findByDeletedFalse();
    Page<Note> findByDeletedFalse(Pageable pageable);
    List<Note> findByUserAndDeletedTrue(User user);
    List<Note> findByUserAndFavoriteTrue(User user);
    List<Note> findByDeletedTrueAndDeletedAtBefore(LocalDateTime limit);
    List<Note> findByDeletedTrueAndDeletedAtIsNull();

    @Query("SELECT DISTINCT t FROM Note n JOIN n.tags t WHERE n.user = :user AND n.deleted = false ORDER BY t")
    List<String> findAllDistinctTagsByUser(@Param("user") User user);

    @Query("SELECT DISTINCT n.category FROM Note n WHERE n.user = :user AND n.category IS NOT NULL AND n.deleted = false ORDER BY n.category")
    List<String> findAllDistinctCategoriesByUser(@Param("user") User user);

    @Query("SELECT DISTINCT t FROM Note n JOIN n.tags t ORDER BY t")
    List<String> findAllDistinctTags();

    @Query("SELECT DISTINCT n.category FROM Note n WHERE n.category IS NOT NULL ORDER BY n.category")
    List<String> findAllDistinctCategories();

    Optional<Note> findByIdAndUser(Long id, User user);
}
