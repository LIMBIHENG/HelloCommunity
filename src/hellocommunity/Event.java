package hellocommunity;

import java.time.*;

/** Immutable event; null cost/end/coordinates mean unknown, never zero or free. */
public record Event(String id, String title, String source, String sourceUrl, String organizer,
        String description, Instant start, Instant end, String zone, String venue, String address,
        Double latitude, Double longitude, boolean locationVerified, String category, Double price,
        String currency, String registrationUrl, Instant retrievedAt, boolean cancelled) {
    /** Validate all records regardless of their input channel. */
    public Event {
        InputValidator.id(id); InputValidator.text(title, 200, true); InputValidator.text(source, 80, true);
        InputValidator.url(sourceUrl); InputValidator.text(organizer, 200, false);
        InputValidator.text(description, 10000, false); InputValidator.text(venue, 300, false);
        InputValidator.text(address, 500, false); InputValidator.text(category, 80, true);
        InputValidator.text(currency, 8, false); InputValidator.url(registrationUrl);
        if(start==null || retrievedAt==null || (end!=null && !end.isAfter(start))) throw new IllegalArgumentException("Invalid event times");
        ZoneId.of(zone);
        if((latitude==null)!=(longitude==null)) throw new IllegalArgumentException("Both coordinates required");
        if(latitude!=null) InputValidator.coordinates(latitude,longitude);
        if(locationVerified && latitude==null) throw new IllegalArgumentException("Verified location requires coordinates");
        if(price!=null && (!Double.isFinite(price) || price<0 || currency.isBlank())) throw new IllegalArgumentException("Invalid cost");
    }
    /** Return a new immutable event for an administrator's title edit. */
    public Event withTitle(String value) {
        return new Event(id,value,source,sourceUrl,organizer,description,start,end,zone,venue,address,
            latitude,longitude,locationVerified,category,price,currency,registrationUrl,retrievedAt,cancelled);
    }
}

