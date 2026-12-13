package dev.saurabh.docintel.service;
import org.apache.tika.Tika;import org.springframework.stereotype.Service;import java.io.ByteArrayInputStream;import java.util.Set;
/** Apache Tika text extraction for PDF/DOCX/TXT/MD uploads. Bounded size and output. */
@Service public class ExtractionService{
 public static final int MAX_BYTES=10*1024*1024; public static final int MAX_CHARS=200_000;
 private static final Set<String> EXT=Set.of("pdf","docx","txt","md");
 private final Tika tika=new Tika();
 public String extract(String filename,byte[] bytes){
  if(bytes==null||bytes.length==0)throw new IllegalArgumentException("Empty file");
  if(bytes.length>MAX_BYTES)throw new IllegalArgumentException("File exceeds 10 MB limit");
  String ext=filename!=null&&filename.contains(".")?filename.substring(filename.lastIndexOf('.')+1).toLowerCase():"";
  if(!EXT.contains(ext))throw new IllegalArgumentException("Only PDF, DOCX, TXT and MD files are supported");
  try{String text=tika.parseToString(new ByteArrayInputStream(bytes));
   if(text==null||text.isBlank())throw new IllegalArgumentException("No extractable text found (scanned documents need OCR, Phase 2)");
   return text.length()>MAX_CHARS?text.substring(0,MAX_CHARS):text;
  }catch(IllegalArgumentException e){throw e;}catch(Exception e){throw new IllegalArgumentException("Could not extract text from file: "+e.getMessage());}
 }
}
