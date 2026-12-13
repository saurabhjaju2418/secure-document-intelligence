package dev.saurabh.docintel.repo;
import dev.saurabh.docintel.domain.*;import org.springframework.data.jpa.repository.JpaRepository;import java.util.*;
public interface AuditLogRepository extends JpaRepository<AuditLog,UUID>{List<AuditLog> findTop100ByOrderByCreatedAtDesc();List<AuditLog> findTop100ByActorOrderByCreatedAtDesc(String actor);}
