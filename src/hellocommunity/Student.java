package hellocommunity;

/** Student role can discover and save but cannot administer shared records. */
public final class Student extends User {
    public Student(String id,String interests,String zone){super(id,interests,zone);}
    @Override public boolean canManageEvents(){return false;}
    @Override public String role(){return "STUDENT";}
    @Override public User withPreferences(String interests,String zone){return new Student(id(),interests,zone);}
}

