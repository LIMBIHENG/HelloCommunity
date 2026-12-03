package hellocommunity;

import java.io.*;
import java.nio.file.*;

/** Array-backed users and preferences; contains no real-account credentials. */
public final class UserRepository {
    private User[] users=new User[8];
    private int count;
    private final Path path;
    public UserRepository(Path path) throws IOException {
        this.path=path;
        if(!Files.exists(path))return;
        try(BufferedReader reader=Files.newBufferedReader(path)) {
            if(!"NEARME_USERS_V1".equals(reader.readLine()))throw new IOException("Unsupported users header");
            String line;
            while((line=reader.readLine())!=null) {
                try {
                    String[] f=FileManager.fields(line,4);
                    User u=switch(f[1]) {case "STUDENT" -> new Student(f[0],f[2],f[3]);case "ADMIN" -> new Admin(f[0],f[2],f[3]);default -> throw new IllegalArgumentException("Invalid role");};
                    if(find(u.id())!=null)throw new IllegalArgumentException("Duplicate user"); append(u);
                }catch(RuntimeException e){throw new IOException("Invalid users file; original preserved",e);}
            }
        }
    }
    public synchronized User find(String id){for(int i=0;i<count;i++)if(users[i].id().equals(id))return users[i];return null;}
    private void append(User u){if(count==users.length){User[] grown=new User[count*2];System.arraycopy(users,0,grown,0,count);users=grown;}users[count++]=u;}
    /** Add once, rolling back failed persistence. */
    public synchronized void add(User user)throws IOException{
        if(find(user.id())!=null)throw new IllegalArgumentException("Duplicate user");append(user);
        try{save();}catch(IOException e){users[--count]=null;throw e;}
    }
    public synchronized void preferences(String id,String interests,String zone)throws IOException{
        for(int i=0;i<count;i++)if(users[i].id().equals(id)){
            User old=users[i];users[i]=old.withPreferences(interests,zone);
            try{save();}catch(IOException e){users[i]=old;throw e;}return;
        }
        throw new IllegalArgumentException("Unknown user");
    }
    private void save()throws IOException{
        StringBuilder out=new StringBuilder("NEARME_USERS_V1\n");
        for(int i=0;i<count;i++)out.append(FileManager.row(users[i].id(),users[i].role(),users[i].interests(),users[i].zone())).append('\n');
        FileManager.write(path,out.toString());
    }
}

