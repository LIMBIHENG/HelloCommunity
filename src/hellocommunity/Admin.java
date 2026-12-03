package hellocommunity;

/** Administrator role adds event maintenance and report generation. */
public final class Admin extends User {
    public Admin(String id,String interests,String zone){super(id,interests,zone);}
    @Override public boolean canManageEvents(){return true;}
    @Override public String role(){return "ADMIN";}
    @Override public User withPreferences(String interests,String zone){return new Admin(id(),interests,zone);}
}

