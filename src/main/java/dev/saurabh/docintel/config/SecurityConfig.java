package dev.saurabh.docintel.config;
import org.springframework.beans.factory.annotation.Value;import org.springframework.context.annotation.*;
import org.springframework.core.convert.converter.Converter;import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.*;import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;import java.util.*;
/** Demo profile: Basic users admin/editor/viewer. oidc profile: JWT roles claim. VIEWER read-only. */
@Configuration @EnableWebSecurity public class SecurityConfig{
 @Value("${docintel.cors-allowed-origins:http://localhost:5173}") private String corsOrigins;
 @Bean PasswordEncoder passwordEncoder(){return PasswordEncoderFactories.createDelegatingPasswordEncoder();}
 @Bean @Profile("!oidc") UserDetailsService demoUsers(PasswordEncoder enc,
  @Value("${docintel.demo.admin-password:demo-admin}") String ap,
  @Value("${docintel.demo.editor-password:demo-editor}") String ep,
  @Value("${docintel.demo.viewer-password:demo-viewer}") String vp){
  return new InMemoryUserDetailsManager(
   User.withUsername("admin").password(enc.encode(ap)).roles("ADMIN","EDITOR","VIEWER").build(),
   User.withUsername("editor").password(enc.encode(ep)).roles("EDITOR","VIEWER").build(),
   User.withUsername("viewer").password(enc.encode(vp)).roles("VIEWER").build());}
 @Bean @Profile("!oidc") SecurityFilterChain demoChain(HttpSecurity http)throws Exception{return base(http).httpBasic(b->{}).build();}
 @Bean @Profile("oidc") SecurityFilterChain oidcChain(HttpSecurity http)throws Exception{return base(http).oauth2ResourceServer(o->o.jwt(j->j.jwtAuthenticationConverter(jwtRoles()))).build();}
 private HttpSecurity base(HttpSecurity http)throws Exception{
  return http.csrf(c->c.disable())
   .headers(h->h.frameOptions(f->f.deny()).contentTypeOptions(c->{})
    .referrerPolicy(r->r.policy(org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
    .permissionsPolicy(p->p.policy("camera=(), microphone=(), geolocation=()")))
   .cors(c->c.configurationSource(corsSource()))
   .sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
   .authorizeHttpRequests(a->a
    .requestMatchers("/actuator/health","/actuator/info","/swagger-ui/**","/swagger-ui.html","/v3/api-docs/**").permitAll()
    .requestMatchers(HttpMethod.POST,"/api/v1/documents","/api/v1/documents/upload","/api/v1/documents/*/share","/api/documents","/api/documents/upload","/api/documents/*/share").hasAnyRole("EDITOR","ADMIN")
    .requestMatchers(HttpMethod.DELETE,"/api/v1/documents/*","/api/documents/*").hasAnyRole("EDITOR","ADMIN")
    .requestMatchers(HttpMethod.GET,"/api/**").hasAnyRole("VIEWER","EDITOR","ADMIN")
    .anyRequest().authenticated());}
 private Converter<Jwt,AbstractAuthenticationToken> jwtRoles(){return jwt->{
  Collection<GrantedAuthority> auth=new ArrayList<>();Object roles=jwt.getClaim("roles");
  if(roles instanceof Collection<?> c)c.forEach(r->auth.add(new SimpleGrantedAuthority("ROLE_"+r)));
  if(auth.isEmpty())auth.add(new SimpleGrantedAuthority("ROLE_VIEWER"));
  return new JwtAuthenticationToken(jwt,auth,jwt.getSubject());};}
 private CorsConfigurationSource corsSource(){
  CorsConfiguration cfg=new CorsConfiguration();
  cfg.setAllowedOrigins(Arrays.stream(corsOrigins.split(",")).map(String::trim).filter(s->!s.isBlank()).toList());
  cfg.setAllowedMethods(List.of("GET","POST","DELETE","OPTIONS"));
  cfg.setAllowedHeaders(List.of("Authorization","Content-Type"));cfg.setMaxAge(3600L);
  UrlBasedCorsConfigurationSource src=new UrlBasedCorsConfigurationSource();src.registerCorsConfiguration("/**",cfg);return src;}
}
