package dev.saurabh.docintel.service;
import dev.saurabh.docintel.api.Dtos.*;import dev.saurabh.docintel.domain.*;import dev.saurabh.docintel.repo.*;
import jakarta.persistence.EntityNotFoundException;import org.springframework.stereotype.Service;import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;import java.security.MessageDigest;import java.text.Normalizer;import java.util.*;import java.util.stream.Collectors;
@Service public class DocumentService{
 private static final int CHUNK=1200;
 private final DocumentRepository docs;private final DocumentChunkRepository chunks;private final DocumentAclRepository acls;
 private final AuditLogRepository audit;private final EncryptionService encryption;private final ExtractionService extraction;private final StorageService storage;
 public DocumentService(DocumentRepository d,DocumentChunkRepository c,DocumentAclRepository a,AuditLogRepository au,EncryptionService e,ExtractionService ex,StorageService st){
  docs=d;chunks=c;acls=a;audit=au;encryption=e;extraction=ex;storage=st;}
 @Transactional public DocumentView ingestText(String user,boolean admin,IngestRequest r){
  return create(user,r.title(),r.sourceName(),"text/plain",r.text().getBytes(StandardCharsets.UTF_8),r.text(),null);}
 @Transactional public DocumentView upload(String user,String title,String filename,String contentType,byte[] bytes){
  String text=extraction.extract(filename,bytes);
  String key=storage.store(filename,bytes);
  String t=(title==null||title.isBlank())?filename:title;
  return create(user,t,filename,contentType==null?"application/octet-stream":contentType,bytes,text,key);}
 private DocumentView create(String user,String title,String source,String type,byte[] original,String text,String storageKey){
  String norm=Normalizer.normalize(text,Normalizer.Form.NFKC);List<String> parts=chunk(norm);
  var doc=docs.save(new DocumentRecord(user,title,source,sha256(norm),parts.size(),type,original.length,storageKey));
  for(int i=0;i<parts.size();i++){var s=encryption.seal(parts.get(i).getBytes(StandardCharsets.UTF_8));chunks.save(new DocumentChunk(doc,i,s.nonce(),s.ciphertext()));}
  log(user,"DOCUMENT_CREATED",title+" ("+source+", "+parts.size()+" chunks)");
  return view(doc,user,false);}
 @Transactional(readOnly=true) public List<DocumentView> list(String user,boolean admin){
  return visible(user,admin).stream().map(d->view(d,user,admin)).toList();}
 @Transactional public List<SearchHit> search(String user,boolean admin,String q){
  Set<String> terms=Arrays.stream(q.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")).filter(s->s.length()>1).collect(Collectors.toSet());
  log(user,"SEARCH",q); if(terms.isEmpty())return List.of();
  List<SearchHit> hits=new ArrayList<>();
  for(var doc:visible(user,admin))for(var ch:chunks.findByDocumentIdOrderByChunkIndex(doc.id)){
   String text=new String(encryption.open(ch.nonce,ch.ciphertext),StandardCharsets.UTF_8);String lower=text.toLowerCase(Locale.ROOT);
   int score=(int)terms.stream().filter(lower::contains).count();
   if(score>0)hits.add(new SearchHit(doc.id,doc.title,ch.chunkIndex,score,doc.sourceName+" \u00b7 chunk "+(ch.chunkIndex+1),excerpt(text,terms)));}
  return hits.stream().sorted(Comparator.comparingInt(SearchHit::score).reversed()).limit(20).toList();}
 @Transactional public DocumentView share(String user,boolean admin,UUID id,ShareRequest r){
  var doc=accessible(user,admin,id,true);
  var acl=acls.findByDocumentIdAndSubject(id,r.subject()).orElseGet(()->new DocumentAcl(doc,r.subject(),r.permission(),user));
  acl.permission=r.permission();acls.save(acl);log(user,"DOCUMENT_SHARED",doc.title+" -> "+r.subject()+" ("+r.permission()+")");
  return view(doc,user,admin);}
 @Transactional public void delete(String user,boolean admin,UUID id){
  var doc=accessible(user,admin,id,true);
  if(!admin&&!doc.ownerSubject.equals(user))throw new EntityNotFoundException("Document not found");
  chunks.deleteByDocumentId(id);acls.deleteByDocumentId(id);storage.delete(doc.storageKey);docs.delete(doc);
  log(user,"DOCUMENT_DELETED",doc.title);}
 @Transactional(readOnly=true) public List<AuditView> auditTrail(String user,boolean admin){
  return (admin?audit.findTop100ByOrderByCreatedAtDesc():audit.findTop100ByActorOrderByCreatedAtDesc(user)).stream().map(AuditView::of).toList();}
 public String storageMode(){return storage.minioConfigured()?"MinIO/S3":"encrypted PostgreSQL (demo fallback; set MINIO_ENDPOINT for MinIO)";}
 private List<DocumentRecord> visible(String user,boolean admin){
  if(admin)return docs.findTop100ByOrderByCreatedAtDesc();
  Map<UUID,DocumentRecord> map=new LinkedHashMap<>();
  docs.findTop100ByOwnerSubjectOrderByCreatedAtDesc(user).forEach(d->map.put(d.id,d));
  acls.findDocumentIdsBySubject(user).forEach(id->docs.findById(id).ifPresent(d->map.putIfAbsent(d.id,d)));
  return map.values().stream().sorted(Comparator.comparing((DocumentRecord d)->d.createdAt).reversed()).limit(100).toList();}
 private DocumentRecord accessible(String user,boolean admin,UUID id,boolean write){
  var doc=docs.findById(id).orElseThrow(()->new EntityNotFoundException("Document not found"));
  if(admin||doc.ownerSubject.equals(user))return doc;
  var acl=acls.findByDocumentIdAndSubject(id,user).orElseThrow(()->new EntityNotFoundException("Document not found"));
  if(write&&!"EDIT".equals(acl.permission))throw new EntityNotFoundException("Document not found");
  return doc;}
 private DocumentView view(DocumentRecord d,String user,boolean admin){
  String access=admin&&!d.ownerSubject.equals(user)?"ADMIN":d.ownerSubject.equals(user)?"OWNER":
   acls.findByDocumentIdAndSubject(d.id,user).map(a->a.permission).orElse("VIEW");
  List<String> shared=acls.findByDocumentId(d.id).stream().map(a->a.subject+" ("+a.permission+")").toList();
  return DocumentView.of(d,access,shared);}
 private void log(String user,String action,String detail){audit.save(new AuditLog(user,action,detail==null?null:detail.substring(0,Math.min(500,detail.length()))));}
 private List<String> chunk(String t){List<String> o=new ArrayList<>();for(int i=0;i<t.length();i+=CHUNK)o.add(t.substring(i,Math.min(t.length(),i+CHUNK)));return o.isEmpty()?List.of(""):o;}
 private String excerpt(String t,Set<String> terms){String l=t.toLowerCase(Locale.ROOT);int at=terms.stream().mapToInt(l::indexOf).filter(i->i>=0).min().orElse(0);int s=Math.max(0,at-100),e=Math.min(t.length(),s+280);return t.substring(s,e).replaceAll("\\s+"," ").trim();}
 private String sha256(String t){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(t.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
}
