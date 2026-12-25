package dev.saurabh.docintel.api;
import dev.saurabh.docintel.api.Dtos.*;import dev.saurabh.docintel.service.DocumentService;
import jakarta.validation.Valid;import jakarta.validation.constraints.NotBlank;
import org.springframework.http.*;import org.springframework.security.core.Authentication;import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;import java.util.*;
@Validated @RestController @RequestMapping({"/api/v1","/api"}) public class DocumentController{ // canonical /api/v1; unversioned /api alias kept. Live VaultFind app is local-first, calls no document API.
 private final DocumentService service;public DocumentController(DocumentService s){service=s;}
 private boolean admin(Authentication a){return a.getAuthorities().stream().anyMatch(x->x.getAuthority().equals("ROLE_ADMIN"));}
 @GetMapping("/me") public MeView me(Authentication a){return new MeView(a.getName(),a.getAuthorities().stream().map(Object::toString).toList(),service.storageMode());}
 @PostMapping("/documents") public DocumentView ingest(Authentication a,@Valid @RequestBody IngestRequest r){return service.ingestText(a.getName(),admin(a),r);}
 @PostMapping(value="/documents/upload",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
 public DocumentView upload(Authentication a,@RequestParam(required=false) String title,@RequestParam("file") MultipartFile file)throws IOException{
  return service.upload(a.getName(),title,file.getOriginalFilename(),file.getContentType(),file.getBytes());}
 @GetMapping("/documents") public List<DocumentView> list(Authentication a){return service.list(a.getName(),admin(a));}
 @GetMapping("/documents/search") public List<SearchHit> search(Authentication a,@RequestParam @NotBlank String q){return service.search(a.getName(),admin(a),q);}
 @PostMapping("/documents/{id}/share") public DocumentView share(Authentication a,@PathVariable UUID id,@Valid @RequestBody ShareRequest r){return service.share(a.getName(),admin(a),id,r);}
 @DeleteMapping("/documents/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(Authentication a,@PathVariable UUID id){service.delete(a.getName(),admin(a),id);}
 @GetMapping("/audit") public List<AuditView> audit(Authentication a){return service.auditTrail(a.getName(),admin(a));}
}
