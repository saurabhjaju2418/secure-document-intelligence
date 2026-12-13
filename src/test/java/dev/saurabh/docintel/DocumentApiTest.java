package dev.saurabh.docintel;
import org.junit.jupiter.api.Test;import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;import org.springframework.test.web.servlet.MockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles({"demo","test"})
class DocumentApiTest{
 @Autowired MockMvc mvc;
 @Test void unauthenticatedRejected()throws Exception{
  mvc.perform(get("/api/documents")).andExpect(status().isUnauthorized());}
 @Test void uploadTxtSearchWithCitationAndAclShare()throws Exception{
  var file=new MockMultipartFile("file","policy.txt","text/plain",
   "Encryption policy: rotate document encryption keys every twelve months and audit access.".getBytes());
  String body=mvc.perform(multipart("/api/documents/upload").file(file).param("title","Key Policy")
    .with(httpBasic("editor","demo-editor")))
   .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Key Policy"))
   .andExpect(jsonPath("$.access").value("OWNER")).andReturn().getResponse().getContentAsString();
  String id=body.replaceAll(".*\"id\":\"([^\"]+)\".*","$1");
  // viewer cannot see it before sharing, and cannot upload
  mvc.perform(get("/api/documents/search").param("q","encryption keys").with(httpBasic("viewer","demo-viewer")))
   .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("Key Policy"))));
  mvc.perform(multipart("/api/documents/upload").file(file).with(httpBasic("viewer","demo-viewer")))
   .andExpect(status().isForbidden());
  // share VIEW to viewer, then search returns citation
  mvc.perform(post("/api/documents/"+id+"/share").contentType("application/json")
    .content("{\"subject\":\"viewer\",\"permission\":\"VIEW\"}").with(httpBasic("editor","demo-editor")))
   .andExpect(status().isOk()).andExpect(jsonPath("$.sharedWith[0]").value("viewer (VIEW)"));
  mvc.perform(get("/api/documents/search").param("q","encryption keys").with(httpBasic("viewer","demo-viewer")))
   .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("policy.txt")));
  // viewer cannot delete; owner can; audit recorded
  mvc.perform(delete("/api/documents/"+id).with(httpBasic("viewer","demo-viewer"))).andExpect(status().isForbidden());
  mvc.perform(get("/api/audit").with(httpBasic("admin","demo-admin")))
   .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("DOCUMENT_SHARED")));
  mvc.perform(delete("/api/documents/"+id).with(httpBasic("editor","demo-editor"))).andExpect(status().isNoContent());}
 @Test void rejectsUnsupportedFileAndSeededDemoVisibleToViewer()throws Exception{
  var exe=new MockMultipartFile("file","evil.exe","application/octet-stream","MZ".getBytes());
  mvc.perform(multipart("/api/documents/upload").file(exe).with(httpBasic("editor","demo-editor")))
   .andExpect(status().isBadRequest());
  mvc.perform(get("/api/documents").with(httpBasic("viewer","demo-viewer")))
   .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("Demo: Vendor Security Policy")));}
 @Test void pdfExtractionWorks()throws Exception{
  String pdf="%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
   +"3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n"
   +"4 0 obj<</Length 58>>stream\nBT /F1 24 Tf 100 700 Td (Quarterly audit retention policy) Tj ET\nendstream endobj\n"
   +"5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF";
  var file=new MockMultipartFile("file","audit.pdf","application/pdf",pdf.getBytes());
  mvc.perform(multipart("/api/documents/upload").file(file).param("title","Audit PDF").with(httpBasic("editor","demo-editor")))
   .andExpect(status().isOk()).andExpect(jsonPath("$.chunkCount").value(org.hamcrest.Matchers.greaterThan(0)));
  mvc.perform(get("/api/documents/search").param("q","audit retention").with(httpBasic("editor","demo-editor")))
   .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("audit.pdf")));}
}
