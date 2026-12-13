package dev.saurabh.docintel.config;
import dev.saurabh.docintel.api.Dtos.*;import dev.saurabh.docintel.repo.DocumentRepository;import dev.saurabh.docintel.service.DocumentService;
import org.springframework.boot.CommandLineRunner;import org.springframework.context.annotation.*;
/** Labelled synthetic demo documents owned by editor, shared VIEW with viewer. */
@Configuration @Profile("demo") public class DemoDataSeeder{
 @Bean CommandLineRunner seed(DocumentRepository docs,DocumentService service){return args->{
  if(docs.count()>0)return;
  var a=service.ingestText("editor",false,new IngestRequest("Demo: Vendor Security Policy","vendor-security-policy.txt",
   "Demo data. All vendors must encrypt documents at rest with AES-256 and rotate keys every twelve months. Access reviews happen quarterly and audit logs are retained for one year."));
  service.share("editor",false,a.id(),new ShareRequest("viewer","VIEW"));
  var b=service.ingestText("editor",false,new IngestRequest("Demo: Travel Reimbursement Guide","travel-guide.txt",
   "Demo data. Employees submit travel receipts within thirty days. Hotel reimbursement is capped per night and flights should be booked fourteen days in advance where possible."));
  service.share("editor",false,b.id(),new ShareRequest("viewer","VIEW"));
  service.ingestText("admin",true,new IngestRequest("Demo: Board Notes (admin only)","board-notes.txt",
   "Demo data. Quarterly planning notes visible to admin only, demonstrating ACL isolation from editor and viewer accounts."));
 };}
}
