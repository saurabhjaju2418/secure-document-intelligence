package dev.saurabh.docintel.domain;
import jakarta.persistence.*;import java.time.Instant;import java.util.UUID;
/** Per-document ACL grant. Owner always has full access; grants add VIEW or EDIT for a subject. */
@Entity @Table(name="document_acl",uniqueConstraints=@UniqueConstraint(name="uq_acl",columnNames={"document_id","subject"}))
public class DocumentAcl{
 @Id public UUID id; @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="document_id",nullable=false) public DocumentRecord document;
 @Column(nullable=false,length=180) public String subject; @Column(nullable=false,length=20) public String permission;
 @Column(name="granted_by",length=180) public String grantedBy; @Column(name="created_at",nullable=false) public Instant createdAt;
 protected DocumentAcl(){} public DocumentAcl(DocumentRecord d,String s,String p,String by){id=UUID.randomUUID();document=d;subject=s;permission=p;grantedBy=by;createdAt=Instant.now();}
}
