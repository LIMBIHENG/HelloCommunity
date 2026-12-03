package hellocommunity;

import java.io.*;
import java.time.*;
import java.util.Scanner;

/** Runnable Scanner workflow; all changes go through the same services as HTTP. */
public final class ConsoleMenu {
    private final Application app;
    private final Scanner input;
    private final PrintStream out;
    private WebServer web;
    public ConsoleMenu(Application app,Scanner input,PrintStream out){this.app=app;this.input=input;this.out=out;}
    /** Invalid numbers, domain input and I/O errors return to menus; EOF quits cleanly. */
    public void run(){
        out.println("HelloCommunity - LOCAL DEMO ONLY. Fixtures are fictional; no real registration availability.");
        try{
            while(true){
                out.println("1 Student demo | 2 Admin demo | 0 Quit");if(!input.hasNextLine())return;String choice=input.nextLine().trim();
                if(choice.equals("0"))return;
                if(!choice.equals("1")&&!choice.equals("2")){out.println("Invalid choice");continue;}
                menu(app.users.find(choice.equals("1")?"student":"admin"));
            }
        }finally{if(web!=null)web.close();}
    }
    private void menu(User user){
        while(true){
            user=app.users.find(user.id());
            out.println(user.role()+": 1 Browse | 2 Search | 3 Saved | 4 Save | 5 Unsave | 6 Preferences | 7 Recommendations/AI | 8 Free time | 9 Start web | 0 Back");
            if(user.canManageEvents())out.println("Admin: 10 Add | 11 Edit | 12 Delete | 13 Report");
            if(!input.hasNextLine())return;
            String choice=input.nextLine().trim();
            try{
                SearchCriteria criteria=SearchCriteria.upcoming(Clock.systemUTC(),user.zone(),14);
                switch(choice){
                    case "0" -> {return;}
                    case "1" -> display(app.events.search(criteria));
                    case "2" -> display(app.events.search(criteria(user)));
                    case "3" -> display(app.events.saved(user));
                    case "4" -> {app.events.save(user,read("Event ID"));out.println("Saved");}
                    case "5" -> {app.events.unsave(user,read("Event ID"));out.println("Unsaved");}
                    case "6" -> {app.events.preferences(user,read("Interests (comma separated categories)"),read("Time zone, e.g. Asia/Kuala_Lumpur"));out.println("Preferences saved");}
                    case "7" -> {RecommendationService.Result result=app.recommendations.recommend(user,app.events.all(),criteria,read("Question"));display(result.events());out.println((result.aiGenerated()?"AI explanation: ":"")+result.message());}
                    case "8" -> {SearchCriteria filters=criteria(user);Instant from=LocalDateTime.parse(read("Free from (yyyy-MM-ddTHH:mm)")).atZone(ZoneId.of(user.zone())).toInstant();Instant to=LocalDateTime.parse(read("Free until (yyyy-MM-ddTHH:mm)")).atZone(ZoneId.of(user.zone())).toInstant();display(FreeTimeMatcher.match(app.events.all(),filters,from,to));out.println("Overlapping times only; travel time and registration availability are not confirmed. Unknown durations excluded.");}
                    case "9" -> {if(web==null){web=new WebServer(app,8080);web.start();}out.println("Local API: http://127.0.0.1:"+web.port());out.println("Your ephemeral demo Bearer token: "+(user.canManageEvents()?web.adminToken():web.studentToken()));}
                    case "10" -> {admin(user);app.events.add(user,readEvent(null));out.println("Event added");}
                    case "11" -> {admin(user);Event previous=app.events.find(read("Event ID"));if(previous==null)throw new IllegalArgumentException("Event not found");app.events.update(user,readEvent(previous));out.println("Event updated");}
                    case "12" -> {app.events.delete(user,read("Event ID"));out.println("Event deleted");}
                    case "13" -> out.println("Report: "+app.reports.generate(app.events.requireUser(user),app.events.all()));
                    default -> out.println("Invalid choice");
                }
            }catch(IllegalArgumentException|java.time.DateTimeException|SecurityException e){out.println("Invalid input or access: "+e.getMessage());}
            catch(IOException e){out.println("File/server operation failed. Existing records retained; check local file permissions or port.");}
            catch(java.util.NoSuchElementException e){return;}
        }
    }
    private void admin(User u){if(!u.canManageEvents())throw new SecurityException("Administrator required");}
    private String read(String label){out.println(label+":");if(!input.hasNextLine())throw new java.util.NoSuchElementException();return input.nextLine().trim();}
    private SearchCriteria criteria(User user){
        int days=Integer.parseInt(read("Days (7,14,30)"));SearchCriteria window=SearchCriteria.upcoming(Clock.systemUTC(),user.zone(),days);
        String query=read("Search text (blank for all)"),category=read("Category (blank for all)"),lat=read("Latitude (blank to omit location)");
        Double latitude=null,longitude=null,radius=null;
        if(!lat.isBlank()){latitude=Double.valueOf(lat);longitude=Double.valueOf(read("Longitude"));radius=Double.valueOf(read("Radius km (5,10,25,50)"));}
        String free=read("Known free only? (yes/no)");if(!free.equals("yes")&&!free.equals("no"))throw new IllegalArgumentException("Use yes or no");
        return new SearchCriteria(window.from(),window.to(),query,category,latitude,longitude,radius,free.equals("yes"));
    }
    /** Full record editor; blank retains defaults and '-' clears an optional field. */
    private Event readEvent(Event old){
        String[] names={"ID","Title","Source","Source URL","Organizer","Description","Start ISO instant (e.g. 2026-12-01T02:00:00Z)","End ISO instant (optional)","Time zone","Venue","Address","Latitude (optional)","Longitude (optional)","Location verified true/false","Category","Price (optional; unknown blank)","Currency","Registration URL","Retrieved at","Cancelled true/false"};
        String[] fields=old==null?new String[]{"","","LOCAL_ADMIN","","","","","","Asia/Kuala_Lumpur","","","","","false","other","","","",Instant.now().toString(),"false"}:FileManager.fields(EventRepository.format(old),20);
        for(int i=0;i<fields.length;i++){
            if(i==2||i==18||(i==0&&old!=null))continue;
            String value=read(names[i]+" ["+fields[i]+"]");if(!value.isEmpty())fields[i]=value.equals("-")?"":value;
        }
        fields[2]="LOCAL_ADMIN";fields[18]=Instant.now().toString();return EventRepository.parse(FileManager.row(fields));
    }
    private void display(Event[] events){
        if(events.length==0)out.println("No matching events.");
        for(Event e:events)out.println(e.id()+" | "+e.title()+" | "+e.start().atZone(ZoneId.of(e.zone()))+" | "+e.source()+" | "+(e.price()==null?"price unknown":e.price()+" "+e.currency())+" | "+(e.locationVerified()?"location verified":"location unverified")+" | "+(e.end()==null?"duration unknown":"ends "+e.end()));
    }
}

