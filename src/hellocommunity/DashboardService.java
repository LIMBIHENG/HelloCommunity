package hellocommunity;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;

/** Java-owned calendar counts, radar buckets and countdown source for browser widgets. */
public final class DashboardService {
    /** Summarize the filtered records in the viewer's zone, never deriving counts with AI. */
    public String summary(Event[] events,String zone,Clock clock,int days){
        ZoneId tz=ZoneId.of(zone);Instant now=clock.instant();LocalDate today=now.atZone(tz).toLocalDate();
        LocalDate monday=today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Instant weekEnd=monday.plusDays(7).atStartOfDay(tz).toInstant();
        Instant weekendStart=monday.plusDays(5).atStartOfDay(tz).toInstant();
        int fixtures=0,week=0,weekend=0;Event next=null;
        for(Event e:events){
            if(e.source().equals("DEMO_FIXTURE"))fixtures++;
            if(e.start().isBefore(weekEnd))week++;
            if(!e.start().isBefore(weekendStart)&&e.start().isBefore(weekEnd))weekend++;
            if(next==null||e.start().isBefore(next.start()))next=e;
        }
        StringBuilder out=new StringBuilder("{\"total\":"+events.length+",\"fixtureCount\":"+fixtures+",\"weekCount\":"+week+",\"weekendCount\":"+weekend+",\"now\":"+Json.quote(now.toString())+",\"today\":"+Json.quote(today.toString())+",\"zone\":"+Json.quote(zone)+",\"next\":"+(next==null?"null":ApiCodec.event(next))+",\"days\":[");
        for(int i=0;i<days;i++){
            LocalDate date=today.plusDays(i);int count=0;StringBuilder ids=new StringBuilder("[");
            for(Event e:events)if(e.start().atZone(tz).toLocalDate().equals(date)){if(count++>0)ids.append(',');ids.append(Json.quote(e.id()));}
            if(i>0)out.append(',');out.append("{\"date\":").append(Json.quote(date.toString())).append(",\"label\":").append(Json.quote(date.format(DateTimeFormatter.ofPattern("EEE d MMM",java.util.Locale.ENGLISH)))).append(",\"count\":").append(count).append(",\"ids\":").append(ids).append("]}");
        }
        return out.append("]}").toString();
    }
    /** Reject non-existent or ambiguous local times instead of silently shifting DST input. */
    public static Instant localInstant(String value,String zone){
        LocalDateTime local=LocalDateTime.parse(value);ZoneId tz=ZoneId.of(zone);
        if(tz.getRules().getValidOffsets(local).size()!=1)throw new IllegalArgumentException("Local time is ambiguous or does not exist; choose another time");
        return local.atZone(tz).toInstant();
    }
}

