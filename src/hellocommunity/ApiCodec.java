package hellocommunity;

import java.time.Instant;

/** Explicit JSON API mapping; preserves unknown values as JSON null. */
public final class ApiCodec {
    private ApiCodec(){ }
    public static String event(Event e){
        String[] names={"id","title","source","sourceUrl","organizer","description","start","end","zone","venue","address","latitude","longitude","locationVerified","category","price","currency","registrationUrl","retrievedAt","cancelled"};
        String[] values={Json.quote(e.id()),Json.quote(e.title()),Json.quote(e.source()),Json.quote(e.sourceUrl()),Json.quote(e.organizer()),Json.quote(e.description()),Json.quote(e.start().toString()),e.end()==null?"null":Json.quote(e.end().toString()),Json.quote(e.zone()),Json.quote(e.venue()),Json.quote(e.address()),num(e.latitude()),num(e.longitude()),Boolean.toString(e.locationVerified()),Json.quote(e.category()),num(e.price()),Json.quote(e.currency()),Json.quote(e.registrationUrl()),Json.quote(e.retrievedAt().toString()),Boolean.toString(e.cancelled())};
        StringBuilder out=new StringBuilder("{");for(int i=0;i<names.length;i++){if(i>0)out.append(',');out.append(Json.quote(names[i])).append(':').append(values[i]);}return out.append('}').toString();
    }
    private static String num(Double d){return d==null?"null":d.toString();}
    public static String events(Event[] events){StringBuilder out=new StringBuilder("[");for(int i=0;i<events.length;i++){if(i>0)out.append(',');out.append(event(events[i]));}return out.append(']').toString();}
    /** Browser distances are derived in Java only when both origin and venue are known. */
    public static String events(Event[] events,SearchCriteria criteria){
        StringBuilder out=new StringBuilder("[");
        for(int i=0;i<events.length;i++){
            if(i>0)out.append(',');Event e=events[i];String record=event(e);
            Double distance=criteria.latitude()!=null&&e.locationVerified()?LocationService.distanceKm(criteria.latitude(),criteria.longitude(),e.latitude(),e.longitude()):null;
            out.append(record,0,record.length()-1).append(",\"distanceKm\":").append(num(distance)).append('}');
        }
        return out.append(']').toString();
    }
    /** Admin payloads describe local records; source identity cannot impersonate a live adapter. */
    public static Event localEvent(Json.Value v){
        return new Event(v.get("id").string(),v.get("title").string(),"LOCAL_ADMIN",v.get("sourceUrl").stringOr(""),v.get("organizer").stringOr(""),v.get("description").stringOr(""),Instant.parse(v.get("start").string()),v.get("end").isNull()?null:Instant.parse(v.get("end").string()),v.get("zone").stringOr("Asia/Kuala_Lumpur"),v.get("venue").stringOr(""),v.get("address").stringOr(""),number(v,"latitude"),number(v,"longitude"),!v.get("locationVerified").isNull()&&v.get("locationVerified").bool(),v.get("category").stringOr("other"),number(v,"price"),v.get("currency").stringOr(""),v.get("registrationUrl").stringOr(""),Instant.now(),!v.get("cancelled").isNull()&&v.get("cancelled").bool());
    }
    private static Double number(Json.Value v,String key){return v.get(key).isNull()?null:v.get(key).number();}
    public static String preferences(User u){return "{\"id\":"+Json.quote(u.id())+",\"role\":"+Json.quote(u.role())+",\"interests\":"+Json.quote(u.interests())+",\"zone\":"+Json.quote(u.zone())+"}";}
}

