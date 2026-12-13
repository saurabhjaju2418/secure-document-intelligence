package dev.saurabh.docintel.service;
import dev.saurabh.docintel.domain.StoredFile;import dev.saurabh.docintel.repo.StoredFileRepository;
import io.minio.*;import org.springframework.beans.factory.annotation.Value;import org.springframework.stereotype.Service;import org.springframework.transaction.annotation.Transactional;
import java.io.ByteArrayInputStream;import java.util.UUID;
/** Original-file storage. If MINIO_ENDPOINT (+keys/bucket) is set, files go to MinIO/S3;
    otherwise they are AES-GCM encrypted into PostgreSQL (honest demo fallback for
    free-tier Render, which has no object storage). Chunks are always encrypted. */
@Service public class StorageService{
 private final StoredFileRepository files;private final EncryptionService encryption;
 @Value("${MINIO_ENDPOINT:}") private String endpoint;@Value("${MINIO_ACCESS_KEY:}") private String access;
 @Value("${MINIO_SECRET_KEY:}") private String secret;@Value("${MINIO_BUCKET:documents}") private String bucket;
 public StorageService(StoredFileRepository f,EncryptionService e){files=f;encryption=e;}
 public boolean minioConfigured(){return !endpoint.isBlank();}
 @Transactional public String store(String filename,byte[] bytes){
  String key=UUID.randomUUID()+"/"+filename.replaceAll("[^A-Za-z0-9._-]","_");
  if(minioConfigured()){
   try{MinioClient c=MinioClient.builder().endpoint(endpoint).credentials(access,secret).build();
    if(!c.bucketExists(BucketExistsArgs.builder().bucket(bucket).build()))c.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
    c.putObject(PutObjectArgs.builder().bucket(bucket).object(key).stream(new ByteArrayInputStream(bytes),bytes.length,-1).build());
   }catch(Exception e){throw new IllegalStateException("MinIO storage failed",e);}
  }else{var s=encryption.seal(bytes);files.save(new StoredFile(key,s.nonce(),s.ciphertext()));}
  return key;}
 @Transactional public void delete(String key){
  if(key==null)return;
  if(minioConfigured()){try{MinioClient c=MinioClient.builder().endpoint(endpoint).credentials(access,secret).build();
   c.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(key).build());}catch(Exception ignored){}}
  else files.deleteByStorageKey(key);}
}
