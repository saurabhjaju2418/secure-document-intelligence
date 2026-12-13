package dev.saurabh.docintel.repo;
import dev.saurabh.docintel.domain.*;import org.springframework.data.jpa.repository.JpaRepository;import java.util.*;
public interface StoredFileRepository extends JpaRepository<StoredFile,UUID>{Optional<StoredFile> findByStorageKey(String storageKey);void deleteByStorageKey(String storageKey);}
