package hellocommunity;

import java.nio.file.*;
import java.net.*;
import java.net.http.*;
import java.time.*;

/** End-to-end contracts required by the browser application. */
public final class WebAppTests {
    public static void main(String[] args)throws Exception{
        Path dir=Files.createTempDirectory(Path.of("build/test-data"),"web-app-");
        try(Application app=new Application(dir,dir.resolve("missing-config.txt"));WebServer server=new WebServer(app,0)){
            server.start();String base="http://127.0.0.1:"+server.port();HttpClient client=HttpClient.newHttpClient();
            CoreTests.check(CoreTests.request(client,base,"/","GET","",null).body().contains("<html"),"same-origin HTML app served");
            CoreTests.check(CoreTests.request(client,base,"/config.txt","GET","",null).statusCode()==404,"private config cannot be served as static content");
            CoreTests.check(CoreTests.request(client,base,"/api/session","GET","",null).statusCode()==401,"session requires authentication");
            CoreTests.check(CoreTests.request(client,base,"/api/session/status","GET","",null).body().equals("null"),"anonymous session discovery avoids an expected browser error");
            HttpResponse<String> login=CoreTests.request(client,base,"/api/session/demo","POST","{}",null);
            CoreTests.check(login.statusCode()==200&&login.body().contains("STUDENT"),"browser can enter student-only demo session");
            String cookie=login.headers().firstValue("Set-Cookie").orElseThrow().split(";",2)[0];
            HttpRequest session=HttpRequest.newBuilder(URI.create(base+"/api/session")).header("Cookie",cookie).GET().build();
            CoreTests.check(client.send(session,HttpResponse.BodyHandlers.ofString()).body().contains("STUDENT"),"HttpOnly session authorizes browser workflow");
            CoreTests.check(CoreTests.request(client,base,"/api/session/admin","POST","{\"token\":\"bad\"}",null).statusCode()==401,"admin browser login rejects guessed token");
            CoreTests.check(CoreTests.request(client,base,"/api/session/admin","POST","{\"token\":"+Json.quote(server.adminToken())+"}",null).body().contains("ADMIN"),"admin capability creates protected browser session");
            CoreTests.check(!CoreTests.request(client,base,"/api/config","GET","",null).body().contains(server.adminToken()),"public configuration contains no admin secret");
            CoreTests.check(CoreTests.request(client,base,"/api/dashboard","GET","",null).body().contains("\"fixtureCount\":3"),"Java dashboard computes fixture counts");
            CoreTests.check(CoreTests.request(client,base,"/api/rankings","GET","",null).statusCode()==401,"ranking requires a local user");
            Json.Value ranked=Json.parse(CoreTests.request(client,base,"/api/rankings?category=technology","GET","",server.studentToken()).body());
            CoreTests.check(ranked.size()==1&&ranked.at(0).get("id").string().equals("demo-2"),"dashboard recommendations use Java eligibility and ranking");
            LocalDate seededDate=app.events.find("demo-2").start().atZone(ZoneId.of("Asia/Kuala_Lumpur")).toLocalDate();
            Json.Value selected=Json.parse(CoreTests.request(client,base,"/api/events?date="+seededDate,"GET","",server.studentToken()).body());
            CoreTests.check(selected.size()==1&&selected.at(0).get("id").string().equals("demo-2"),"calendar day filters in user's Java time zone");
            CoreTests.check(CoreTests.request(client,base,"/api/events?date=bad","GET","",server.studentToken()).statusCode()==400,"invalid calendar date is rejected");
            String slot="{\"localFrom\":\""+seededDate+"T10:00\",\"localTo\":\""+seededDate+"T13:00\",\"zone\":\"Asia/Kuala_Lumpur\"}";
            Json.Value free=Json.parse(CoreTests.request(client,base,"/api/free-time?date="+seededDate.minusDays(1),"POST",slot,server.studentToken()).body());
            CoreTests.check(free.get("events").size()==1,"explicit free-time slot is independent of the dashboard date filter");
            CoreTests.check(CoreTests.request(client,base,"/api/free-time","POST","{\"localFrom\":\"2026-11-20T10:00\",\"localTo\":\"2026-11-20T13:00\",\"zone\":\"Asia/Kuala_Lumpur\"}",server.studentToken()).statusCode()==200,"Java parses local free-time input");
            CoreTests.check(CoreTests.request(client,base,"/api/events/missing/insights","GET","",null).statusCode()==404,"insights returns 404 for unknown event");
            CoreTests.check(CoreTests.request(client,base,"/api/events/demo-1/insights","GET","",null).statusCode()==503,"insights reports 503 when Tavily is unconfigured");
        }
        System.out.println("WEB APP CONTRACTS PASSED");
    }
}

