package hellocommunity;

import java.io.*;
import java.nio.file.*;

/** Typed saved-record array, scoped by user ID and persisted as text. */
public final class SavedEventRepository {
    private record Saved(String userId,String eventId) { }
    private Saved[] records=new Saved[8];
    private int count;
    private final Path path;
    public SavedEventRepository(Path path)throws IOException{
        this.path=path;if(!Files.exists(path))return;
        try(BufferedReader reader=Files.newBufferedReader(path)){
            if(!"NEARME_SAVED_V1".equals(reader.readLine()))throw new IOException("Unsupported saved header");
            String line;
            while((line=reader.readLine())!=null){
                try{String[] f=FileManager.fields(line,2);InputValidator.id(f[0]);InputValidator.id(f[1]);
                    if(index(f[0],f[1])>=0)throw new IllegalArgumentException("Duplicate saved record");append(new Saved(f[0],f[1]));}
                catch(RuntimeException e){throw new IOException("Invalid saved file; original preserved",e);}
            }
        }
    }
    private int index(String u,String e){for(int i=0;i<count;i++)if(records[i].userId().equals(u)&&records[i].eventId().equals(e))return i;return -1;}
    private void append(Saved value){if(count==records.length){Saved[] grown=new Saved[count*2];System.arraycopy(records,0,grown,0,count);records=grown;}records[count++]=value;}
    /** Saving twice is idempotent. */
    public synchronized void add(String u,String e)throws IOException{
        InputValidator.id(u);InputValidator.id(e);if(index(u,e)>=0)return;append(new Saved(u,e));
        try{save();}catch(IOException error){records[--count]=null;throw error;}
    }
    public synchronized void delete(String u,String e)throws IOException{
        int index=index(u,e);if(index<0)return;
        Saved[] old=records.clone();int oldCount=count;
        System.arraycopy(records,index+1,records,index,count-index-1);records[--count]=null;
        try{save();}catch(IOException error){records=old;count=oldCount;throw error;}
    }
    public synchronized String[] ids(String user){
        String[] result=new String[count];int n=0;
        for(int i=0;i<count;i++)if(records[i].userId().equals(user))result[n++]=records[i].eventId();
        String[] exact=new String[n];System.arraycopy(result,0,exact,0,n);return exact;
    }
    private void save()throws IOException{
        StringBuilder out=new StringBuilder("NEARME_SAVED_V1\n");
        for(int i=0;i<count;i++)out.append(FileManager.row(records[i].userId(),records[i].eventId())).append('\n');
        FileManager.write(path,out.toString());
    }
}

