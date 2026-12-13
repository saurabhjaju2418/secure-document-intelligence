package dev.saurabh.docintel.domain;
import jakarta.persistence.*;import java.util.UUID;
/** Encrypted original file when no MinIO/S3 endpoint is configured (demo fallback storage). */
@Entity @Table(name="stored_files")
public class StoredFile{
 @Id public UUID id; @Column(name="storage_key",nullable=false,unique=true,length=300) public String storageKey;
 @Column(name="nonce",nullable=false,length=12) public byte[] nonce; @Column(name="ciphertext",nullable=false,columnDefinition="bytea") public byte[] ciphertext;
 protected StoredFile(){} public StoredFile(String k,byte[] n,byte[] c){id=UUID.randomUUID();storageKey=k;nonce=n;ciphertext=c;}
}
