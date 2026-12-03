package hellocommunity;

import java.util.Locale;

/** Conservative display deduplication; all original source records remain persisted. */
public final class EventDeduplicator {
    private String normalize(String text){return text.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();}
    /** Exact start avoids merging recurring events on different dates. Empty venues never match. */
    public boolean same(Event a,Event b){
        if(a.id().equals(b.id()))return true;
        if(!a.start().equals(b.start()))return false;
        if(!a.sourceUrl().isBlank()&&a.sourceUrl().equals(b.sourceUrl()))return true;
        return !normalize(a.venue()).isEmpty()&&normalize(a.title()).equals(normalize(b.title()))&&normalize(a.venue()).equals(normalize(b.venue()));
    }
    /** First matching record is canonical; preserve sources through provenance(). */
    public Event[] unique(Event[] events){
        Event[] result=new Event[events.length];int count=0;
        for(Event event:events){boolean duplicate=false;for(int i=0;i<count;i++)if(same(result[i],event)){duplicate=true;break;}if(!duplicate)result[count++]=event;}
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return exact;
    }
    public Event[] provenance(Event canonical,Event[] events){
        Event[] result=new Event[events.length];int count=0;
        for(Event event:events)if(same(canonical,event))result[count++]=event;
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return exact;
    }
}

