package hellocommunity;

import java.time.ZoneId;

/** Encapsulated immutable parent for role-specific permissions and menus. */
public abstract class User {
    private final String id, interests, zone;
    protected User(String id, String interests, String zone) {
        this.id=InputValidator.id(id); this.interests=InputValidator.text(interests,500,false);
        this.zone=ZoneId.of(zone).getId();
    }
    public final String id(){return id;}
    public final String interests(){return interests;}
    public final String zone(){return zone;}
    public abstract boolean canManageEvents();
    public abstract String role();
    /** Preserve runtime role while replacing immutable preferences. */
    public abstract User withPreferences(String interests,String zone);
}

