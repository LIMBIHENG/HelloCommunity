package hellocommunity;

import java.time.*;
import java.util.Locale;

/** Validated half-open date window and optional location and known-free filters. */
public record SearchCriteria(Instant from,Instant to,String query,String category,Double latitude,Double longitude,Double radiusKm,boolean freeOnly){
    public SearchCriteria{
        if(from==null||to==null||!to.isAfter(from))throw new IllegalArgumentException("Invalid date range");
        InputValidator.text(query,200,false);InputValidator.text(category,80,false);
        if((latitude==null)!=(longitude==null))throw new IllegalArgumentException("Both coordinates required");
        if(latitude!=null)InputValidator.coordinates(latitude,longitude);
        if(radiusKm!=null&&(latitude==null||!Double.isFinite(radiusKm)||radiusKm<=0||radiusKm>50))throw new IllegalArgumentException("Radius must be above 0 and at most 50 km, with coordinates");
    }
    /** Calendar-day window in the selected zone; ongoing events are retained. */
    public static SearchCriteria upcoming(Clock clock,String zone,int days){
        if(days!=7&&days!=14&&days!=30)throw new IllegalArgumentException("Choose 7, 14 or 30 days");
        ZonedDateTime now=clock.instant().atZone(ZoneId.of(zone));
        return new SearchCriteria(now.toInstant(),now.toLocalDate().plusDays(days).atStartOfDay(now.getZone()).toInstant(),"","",null,null,null,false);
    }
    /** Unknown location cannot satisfy a radius and unknown price cannot satisfy free. */
    public boolean matches(Event e){
        if(e.cancelled()||!e.start().isBefore(to)||(e.end()==null?e.start().isBefore(from):!e.end().isAfter(from)))return false;
        if(!category.isBlank()&&!e.category().equalsIgnoreCase(category))return false;
        if(!(e.title()+" "+e.description()+" "+e.venue()).toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT)))return false;
        if(freeOnly&&(e.price()==null||e.price()!=0))return false;
        return radiusKm==null||(e.locationVerified()&&LocationService.distanceKm(latitude,longitude,e.latitude(),e.longitude())<=radiusKm);
    }
}

