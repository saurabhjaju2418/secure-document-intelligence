package dev.saurabh.docintel.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
@Entity @Table(name="audit_log",indexes=@Index(name="idx_audit_created",columnList="created_at"))
public class AuditLog{
 @Id public UUID id; @Column(nullable=false,length=180) public String actor; @Column(nullable=false,length=60) public String action;
 @Column(length=500) public String detail; @Column(name="created_at",nullable=false) public Instant createdAt;
 protected AuditLog(){} public AuditLog(String a,String act,String d){id=UUID.randomUUID();actor=a;action=act;detail=d;createdAt=Instant.now();}
}
