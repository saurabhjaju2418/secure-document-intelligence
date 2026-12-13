package dev.saurabh.docintel.service;
import jakarta.annotation.PostConstruct;import org.springframework.beans.factory.annotation.Value;import org.springframework.stereotype.Component;
import javax.crypto.Cipher;import javax.crypto.spec.GCMParameterSpec;import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;import java.security.MessageDigest;import java.security.SecureRandom;import java.util.Base64;
/** AES-256-GCM. Key from DOCUMENT_ENCRYPTION_KEY (base64 32 bytes) or derived via SHA-256
    from DOCUMENT_ENCRYPTION_PASSPHRASE (Render generateValue friendly). Demo default is
    documented and must be changed for any non-demo use. */
@Component public class EncryptionService{
 @Value("${DOCUMENT_ENCRYPTION_KEY:}") private String configuredKey;
 @Value("${DOCUMENT_ENCRYPTION_PASSPHRASE:}") private String passphrase;
 private SecretKeySpec key;private final SecureRandom random=new SecureRandom();
 @PostConstruct void initialize()throws Exception{
  byte[] raw;
  if(!configuredKey.isBlank()){raw=Base64.getDecoder().decode(configuredKey);if(raw.length!=32)throw new IllegalStateException("DOCUMENT_ENCRYPTION_KEY must decode to 32 bytes");}
  else{String p=passphrase.isBlank()?"demo-only-change-me-docintel":passphrase;raw=MessageDigest.getInstance("SHA-256").digest(p.getBytes(StandardCharsets.UTF_8));}
  key=new SecretKeySpec(raw,"AES");}
 public Sealed seal(byte[] plain){try{byte[] n=new byte[12];random.nextBytes(n);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key,new GCMParameterSpec(128,n));return new Sealed(n,c.doFinal(plain));}catch(Exception e){throw new IllegalStateException("Encryption failed",e);}}
 public byte[] open(byte[] nonce,byte[] cipher){try{Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,nonce));return c.doFinal(cipher);}catch(Exception e){throw new IllegalStateException("Decryption/authentication failed",e);}}
 public record Sealed(byte[] nonce,byte[] ciphertext){}
}
