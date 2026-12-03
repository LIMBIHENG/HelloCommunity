package hellocommunity;

import java.time.Instant;

/** Strict time overlap with deterministic location/category/cost filtering. */
public final class FreeTimeMatcher {
    private FreeTimeMatcher(){ }
    /** Unknown duration is excluded because overlap cannot be confirmed. */
    public static Event[] match(Event[] events,SearchCriteria criteria,Instant from,Instant to){
        if(from==null||to==null||!to.isAfter(from))throw new IllegalArgumentException("Invalid free-time range");
        Event[] result=new Event[events.length];int count=0;
        for(Event event:events)if(criteria.matches(event)&&event.end()!=null&&event.start().isBefore(to)&&event.end().isAfter(from))result[count++]=event;
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return new EventDeduplicator().unique(exact);
    }
}

