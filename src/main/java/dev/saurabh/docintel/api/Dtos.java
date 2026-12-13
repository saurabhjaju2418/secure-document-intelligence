package dev.saurabh.docintel.api;
import dev.saurabh.docintel.domain.*;import jakarta.validation.constraints.*;import java.time.Instant;import java.util.*;
public final class Dtos{private Dtos(){}
 public record IngestRequest(@NotBlank @Size(max=240) String title,@NotBlank @Size(max=240) String sourceName,@NotBlank @Size(max=200000) String text){}
 public record ShareRequest(@NotBlank @Size(max=180) String subject,@NotBlank @Pattern(regexp="VIEW|EDIT") String permission){}
 public record DocumentView(UUID id,String title,String sourceName,String contentType,long fileSize,int chunkCount,String owner,String access,List<String> sharedWith,Instant createdAt){
  public static DocumentView of(DocumentRecord d,String access,List<String> shared){return new DocumentView(d.id,d.title,d.sourceName,d.contentType,d.fileSize,d.chunkCount,d.ownerSubject,access,shared,d.createdAt);}}
 public record SearchHit(UUID documentId,String title,int chunkIndex,int score,String citation,String excerpt){}
 public record AuditView(String actor,String action,String detail,Instant createdAt){public static AuditView of(AuditLog a){return new AuditView(a.actor,a.action,a.detail,a.createdAt);}}
 public record MeView(String user,List<String> roles,String storageMode){}
}
