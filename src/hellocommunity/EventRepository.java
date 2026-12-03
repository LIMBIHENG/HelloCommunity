package hellocommunity;

import java.io.*;
import java.nio.file.*;
import java.time.Instant;

/** Single-process synchronized event storage in a typed array plus explicit count. */
public final class EventRepository {
    private Event[] events=new Event[8];
    private int count;
    private final Path path;
    /** Load strictly; malformed files abort startup without overwriting original data. */
    public EventRepository(Path path) throws IOException {
        this.path=path;
        if(!Files.exists(path)) return;
        try(BufferedReader reader=Files.newBufferedReader(path)) {
            if(!"NEARME_EVENTS_V1".equals(reader.readLine())) throw new IOException("Unsupported events file header");
            String line; int lineNumber=1;
            while((line=reader.readLine())!=null) {
                lineNumber++;
                try { Event event=parse(line); if(find(event.id())!=null) throw new IllegalArgumentException("Duplicate ID"); append(event); }
                catch(RuntimeException e) { throw new IOException("Invalid events.txt row " + lineNumber + "; original file preserved",e); }
            }
        }
    }
    /** Return a defensive array snapshot; records themselves are immutable. */
    public synchronized Event[] all() { Event[] result=new Event[count]; System.arraycopy(events,0,result,0,count); return result; }
    public synchronized Event find(String id) { for(int i=0;i<count;i++) if(events[i].id().equals(id)) return events[i]; return null; }
    private void append(Event event) {
        if(count==events.length) { Event[] next=new Event[count*2]; System.arraycopy(events,0,next,0,count); events=next; }
        events[count++]=event;
    }
    /** Persist first logically: rollback memory if the replace operation fails. */
    public synchronized void add(Event event) throws IOException {
        if(find(event.id())!=null) throw new IllegalArgumentException("Event ID already exists");
        append(event);
        try { save(); } catch(IOException e) { events[--count]=null; throw e; }
    }
    public synchronized void update(Event event) throws IOException {
        for(int i=0;i<count;i++) if(events[i].id().equals(event.id())) {
            Event previous=events[i]; events[i]=event;
            try {save();} catch(IOException e) {events[i]=previous;throw e;} return;
        }
        throw new IllegalArgumentException("Event not found");
    }
    public synchronized void delete(String id) throws IOException {
        Event[] previous=all(); int previousCount=count;
        for(int i=0;i<count;i++) if(events[i].id().equals(id)) {
            System.arraycopy(events,i+1,events,i,count-i-1); events[--count]=null;
            try {save();} catch(IOException e) {events=previous;count=previousCount;throw e;} return;
        }
        throw new IllegalArgumentException("Event not found");
    }
    private void save() throws IOException {
        StringBuilder data=new StringBuilder("NEARME_EVENTS_V1\n");
        for(int i=0;i<count;i++) data.append(format(events[i])).append('\n');
        FileManager.write(path,data.toString());
    }
    static String format(Event e) {
        return FileManager.row(e.id(),e.title(),e.source(),e.sourceUrl(),e.organizer(),e.description(),e.start().toString(),
            nullable(e.end()),e.zone(),e.venue(),e.address(),nullable(e.latitude()),nullable(e.longitude()),
            Boolean.toString(e.locationVerified()),e.category(),nullable(e.price()),e.currency(),e.registrationUrl(),
            e.retrievedAt().toString(),Boolean.toString(e.cancelled()));
    }
    private static String nullable(Object value) {return value==null?"":value.toString();}
    private static boolean bool(String value) {if(!value.equals("true")&&!value.equals("false")) throw new IllegalArgumentException("Invalid boolean");return value.equals("true");}
    static Event parse(String line) {
        String[] f=FileManager.fields(line,20);
        return new Event(f[0],f[1],f[2],f[3],f[4],f[5],Instant.parse(f[6]),f[7].isEmpty()?null:Instant.parse(f[7]),
            f[8],f[9],f[10],f[11].isEmpty()?null:Double.valueOf(f[11]),f[12].isEmpty()?null:Double.valueOf(f[12]),
            bool(f[13]),f[14],f[15].isEmpty()?null:Double.valueOf(f[15]),f[16],f[17],Instant.parse(f[18]),bool(f[19]));
    }
}

