package hellocommunity;

import java.nio.file.Path;
import java.util.Scanner;

/** IDE-compatible entry point; defaults to the compulsory Scanner console. */
public final class Main {
    private Main(){ }
    /** --web starts the loopback API; optional second argument selects the data directory. */
    public static void main(String[] args){
        Path data=Path.of(args.length>1?args[1]:"data");
        try(Application app=new Application(data,Path.of("config.txt"))){
            if(args.length>0&&args[0].equals("--web")){
                try(WebServer web=new WebServer(app,8080)){
                    web.start();System.out.println("LOCAL DEMO ONLY: http://127.0.0.1:"+web.port());
                    System.out.println("Student Bearer token: "+web.studentToken());System.out.println("Admin Bearer token: "+web.adminToken());
                    System.out.println("Keep tokens private. Ctrl+C stops the server.");
                    Thread.currentThread().join();
                }
            }else{try(Scanner scanner=new Scanner(System.in)){new ConsoleMenu(app,scanner,System.out).run();}}
        }catch(InterruptedException e){Thread.currentThread().interrupt();}
        catch(Exception e){System.err.println("Startup failed: "+e.getMessage());System.exit(1);}
    }
}

