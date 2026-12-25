package dev.saurabh.docintel;
import org.junit.jupiter.api.Test;import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
/** API versioning: /api/v1 is canonical; unversioned /api stays as a backward-compatible alias.
 *  The live VaultFind app is local-first and calls no document API; this covers the optional backend. */
@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles({"demo","test"})
class ApiVersioningTest{
 @Autowired MockMvc mvc;
 @Test void v1RoutesWork()throws Exception{
  mvc.perform(get("/api/v1/documents").with(httpBasic("viewer","demo-viewer"))).andExpect(status().isOk());
  mvc.perform(get("/api/v1/me").with(httpBasic("viewer","demo-viewer"))).andExpect(status().isOk());}
 @Test void legacyUnversionedRoutesStillWork()throws Exception{
  mvc.perform(get("/api/documents").with(httpBasic("viewer","demo-viewer"))).andExpect(status().isOk());}
 @Test void v1KeepsRoleRules()throws Exception{
  mvc.perform(get("/api/v1/documents")).andExpect(status().isUnauthorized());
  mvc.perform(delete("/api/v1/documents/00000000-0000-0000-0000-000000000000")
   .with(httpBasic("viewer","demo-viewer"))).andExpect(status().isForbidden());}
}
