package dev.saurabh.docintel;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import java.net.URI;
@SpringBootApplication
public class DocumentApplication {
 public static void main(String[] args){ normalizeDatabaseUrl(); SpringApplication.run(DocumentApplication.class,args); }
 /** Render DATABASE_URL is postgres://user:pass@host/db; JDBC needs jdbc:postgresql://... */
 static void normalizeDatabaseUrl(){
  String url=System.getenv("DATABASE_URL");
  if(url==null||!(url.startsWith("postgres://")||url.startsWith("postgresql://")))return;
  URI uri=URI.create(url); int port=uri.getPort()==-1?5432:uri.getPort();
  System.setProperty("spring.datasource.url","jdbc:postgresql://"+uri.getHost()+":"+port+uri.getPath()+(uri.getQuery()==null?"":"?"+uri.getQuery()));
  if(uri.getUserInfo()!=null){String[] p=uri.getUserInfo().split(":",2);System.setProperty("spring.datasource.username",p[0]);if(p.length>1)System.setProperty("spring.datasource.password",p[1]);}
 }
}
