package hellocommunity;

import java.time.Duration;
import java.util.Locale;

/** Deterministic scoring; AI never decides event inclusion or ranking. */
public final class RecommendationEngine {
    /** Filter then insertion-sort by score, start and ID for reproducible ties. */
    public Event[] rank(User user,Event[] candidates,SearchCriteria criteria){
        Event[] result=new Event[candidates.length];int count=0;
        for(Event event:candidates)if(criteria.matches(event)){
            int index=count;
            while(index>0&&before(event,result[index-1],user,criteria)){result[index]=result[index-1];index--;}
            result[index]=event;count++;
        }
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return new EventDeduplicator().unique(exact);
    }
    private boolean before(Event a,Event b,User user,SearchCriteria c){
        int comparison=Double.compare(score(a,user,c),score(b,user,c));
        if(comparison!=0)return comparison>0;
        comparison=a.start().compareTo(b.start());return comparison<0||(comparison==0&&a.id().compareTo(b.id())<0);
    }
    private double score(Event e,User u,SearchCriteria c){
        double score=0;
        for(String interest:u.interests().toLowerCase(Locale.ROOT).split(","))if(!interest.isBlank()&&e.category().toLowerCase(Locale.ROOT).equals(interest.trim())){score+=40;break;}
        if(e.price()!=null&&e.price()==0)score+=10;
        if(c.latitude()!=null&&e.locationVerified())score+=Math.max(0,30-LocationService.distanceKm(c.latitude(),c.longitude(),e.latitude(),e.longitude()));
        score+=Math.max(0,20-Math.max(0,Duration.between(c.from(),e.start()).toHours())/24.0);return score;
    }
}

