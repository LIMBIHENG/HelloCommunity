package hellocommunity;

import java.io.*;
import java.nio.channels.*;
import java.nio.file.*;
import java.time.*;

/** Wires one set of services for both interfaces and seeds explicitly fictional demo data. */
public final class Application implements AutoCloseable {
    final UserRepository users;
    final EventService events;
    final RecommendationService recommendations;
    final ReportManager reports;
    final AIHelper ai;
    final LumaAdapter luma;
    final TavilyAdapter tavily;
    final ConfigManager config;
    private final FileChannel lockChannel;
    private final FileLock lock;
    /** A directory lock prevents two processes overwriting the same text database. */
    public Application(Path directory,Path config)throws IOException{
        Files.createDirectories(directory);
        lockChannel=FileChannel.open(directory.resolve("instance.lock"),StandardOpenOption.CREATE,StandardOpenOption.WRITE);
        try{lock=lockChannel.tryLock();if(lock==null)throw new IOException("Data directory is already in use");}
        catch(IOException|RuntimeException e){lockChannel.close();throw e;}
        try{
            boolean freshEvents=!Files.exists(directory.resolve("events.txt"));
            EventRepository repository=new EventRepository(directory.resolve("events.txt"));
            users=new UserRepository(directory.resolve("users.txt"));
            if(users.find("student")==null)users.add(new Student("student","education,technology","Asia/Kuala_Lumpur"));
            if(users.find("admin")==null)users.add(new Admin("admin","","Asia/Kuala_Lumpur"));
            events=new EventService(repository,users,new SavedEventRepository(directory.resolve("saved.txt")));
            if(freshEvents){
                Instant start=LocalDate.now(ZoneId.of("Asia/Kuala_Lumpur")).plusDays(1).atTime(10,0).atZone(ZoneId.of("Asia/Kuala_Lumpur")).toInstant();
                for(int i=1;i<=3;i++)repository.add(new Event("demo-"+i,"[DEMO] "+new String[]{"Study workshop","Campus coding circle","Community opportunity"}[i-1],
                    "DEMO_FIXTURE","","Fictional demonstration organizer","Sample only; this is not a real event. No registration is available.",start.plusSeconds((i-1)*86400L),start.plusSeconds((i-1)*86400L+7200),
                    "Asia/Kuala_Lumpur","Fictional demo venue","",null,null,false,i==2?"technology":"education",i==1?0.0:null,i==1?"MYR":"","",Instant.now(),false));
            }
            this.config=new ConfigManager(config);
            ai=new AIHelper(this.config);
            luma=new LumaAdapter(this.config,directory.resolve("luma_cache.txt"));
            tavily=new TavilyAdapter(this.config);
            recommendations=new RecommendationService(new RecommendationEngine(),ai,directory.resolve("ai_log.txt"));
            reports=new ReportManager(directory.resolve("reports"));
        }catch(IOException|RuntimeException e){lock.release();lockChannel.close();throw e;}
    }
    @Override public void close()throws IOException{lock.release();lockChannel.close();}
}

