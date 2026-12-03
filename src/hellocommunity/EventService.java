package hellocommunity;

import java.io.IOException;

/** Shared workflow boundary used by the Scanner console and HTTP API. */
public final class EventService {
    private final EventRepository events;
    private final UserRepository users;
    private final SavedEventRepository saved;
    public EventService(EventRepository events,UserRepository users,SavedEventRepository saved){this.events=events;this.users=users;this.saved=saved;}
    /** Resolve trusted stored permissions rather than accepting caller-supplied roles. */
    public User requireUser(User user){
        User stored=user==null?null:users.find(user.id());
        if(stored==null)throw new SecurityException("Sign in required");return stored;
    }
    private void requireAdmin(User user){if(!requireUser(user).canManageEvents())throw new SecurityException("Administrator required");}
    public synchronized void add(User user,Event event)throws IOException{requireAdmin(user);events.add(event);}
    public synchronized void update(User user,Event event)throws IOException{requireAdmin(user);events.update(event);}
    public synchronized void delete(User user,String id)throws IOException{requireAdmin(user);events.delete(id);}
    public Event find(String id){return events.find(id);}
    public Event[] all(){return events.all();}
    public Event[] provenance(String id){Event canonical=find(id);if(canonical==null)throw new IllegalArgumentException("Event not found");return new EventDeduplicator().provenance(canonical,events.all());}
    public Event[] search(SearchCriteria criteria){
        Event[] snapshot=events.all(),result=new Event[snapshot.length];int count=0;
        for(Event e:snapshot)if(criteria.matches(e))result[count++]=e;
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return new EventDeduplicator().unique(exact);
    }
    public synchronized void save(User user,String id)throws IOException{requireUser(user);if(events.find(id)==null)throw new IllegalArgumentException("Event not found");saved.add(user.id(),id);}
    public synchronized void unsave(User user,String id)throws IOException{requireUser(user);saved.delete(user.id(),id);}
    public synchronized Event[] saved(User user){
        requireUser(user);String[] ids=saved.ids(user.id());Event[] result=new Event[ids.length];int count=0;
        for(String id:ids){Event e=events.find(id);if(e!=null)result[count++]=e;}
        Event[] exact=new Event[count];System.arraycopy(result,0,exact,0,count);return exact;
    }
    public void preferences(User user,String interests,String zone)throws IOException{requireUser(user);users.preferences(user.id(),interests,zone);}
}

