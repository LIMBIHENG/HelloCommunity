package hellocommunity;

import java.io.IOException;
import java.nio.file.*;
import java.time.Instant;

/** Generates persisted plain-text audit reports with a two-dimensional summary array. */
public final class ReportManager {
    private final Path directory;
    public ReportManager(Path directory){this.directory=directory;}
    /** Caller must supply a trusted repository-resolved user. */
    public String generate(User user,Event[] events)throws IOException{
        if(user==null||!user.canManageEvents())throw new SecurityException("Administrator required");
        int[][] totals=new int[2][2]; // rows: fixture/non-fixture; columns: active/cancelled
        StringBuilder text=new StringBuilder("HelloCommunity event report\nGenerated: "+Instant.now()+"\n");
        for(Event e:events){totals[e.source().equals("DEMO_FIXTURE")?0:1][e.cancelled()?1:0]++;
            text.append(FileManager.row(e.id(),e.title(),e.source(),e.start().toString(),e.locationVerified()?"location verified":"location unverified",e.price()==null?"price unknown":e.price()+" "+e.currency())).append('\n');}
        text.append("Fixture active/cancelled: ").append(totals[0][0]).append('/').append(totals[0][1]).append('\n');
        text.append("Other active/cancelled: ").append(totals[1][0]).append('/').append(totals[1][1]).append('\n');
        Path path=directory.resolve("events-report.txt");FileManager.write(path,text.toString());return path.toAbsolutePath().toString();
    }
}

