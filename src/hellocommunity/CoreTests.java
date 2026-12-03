package hellocommunity;

import java.nio.file.*;
import java.time.*;

/** Dependency-free behavior tests; all data lives in disposable temporary directories. */
public final class CoreTests {
    private static int passed;
    static void check(boolean condition, String name) {
        if (!condition) throw new AssertionError(name);
        passed++; System.out.println("PASS " + name);
    }
    static Event event(String id, String title) {
        return new Event(id, title, "DEMO_FIXTURE", "https://example.invalid/" + id,
            "Demo organizer", "Fictional\nrecord | \\ unicode: \u5b66\u751f", Instant.parse("2026-12-01T02:00:00Z"),
            Instant.parse("2026-12-01T04:00:00Z"), "Asia/Kuala_Lumpur", "Demo venue", "Demo address",
            3.12, 101.65, true, "education", null, "MYR", "", Instant.parse("2026-11-17T00:00:00Z"), false);
    }
    public static void main(String[] args) throws Exception {
        Files.createDirectories(Path.of("build", "test-data"));
        Path dir = Files.createTempDirectory(Path.of("build", "test-data"), "hellocommunity-core-");
        Path path = dir.resolve("events.txt");
        EventRepository repo = new EventRepository(path);
        for (int i=0;i<40;i++) repo.add(event("e"+i, "Event " + i));
        check(repo.all().length==40, "array capacity grows without losing records");
        check(new EventRepository(path).find("e39").title().equals("Event 39"), "restart reads complete records");
        check(new EventRepository(path).find("e0").description().equals("Fictional\nrecord | \\ unicode: \u5b66\u751f"), "UTF-8 and escaped text round trip");
        repo.update(event("e0", "Changed"));
        check(repo.find("e0").title().equals("Changed"), "update by stable ID");
        repo.delete("e1");
        check(repo.find("e1")==null && new EventRepository(path).all().length==39, "delete persists and compacts array");
        try { repo.add(event("e0", "Duplicate")); throw new AssertionError("duplicate accepted"); }
        catch (IllegalArgumentException expected) { check(repo.all().length==39, "duplicate ID rejected without mutation"); }
        Files.writeString(path, "broken row\n", StandardOpenOption.APPEND);
        String damaged = Files.readString(path);
        try { new EventRepository(path); throw new AssertionError("malformed file loaded"); }
        catch (java.io.IOException expected) { check(Files.readString(path).equals(damaged), "malformed source preserved exactly"); }
        try { event("../bad", "Bad"); throw new AssertionError("invalid ID"); }
        catch (IllegalArgumentException expected) { check(true,"unsafe ID rejected"); }
        UserRepository users=new UserRepository(dir.resolve("users.txt"));
        users.add(new Student("student", "education", "Asia/Kuala_Lumpur"));
        users.add(new Admin("admin", "", "Asia/Kuala_Lumpur"));
        User student=users.find("student"), admin=users.find("admin");
        check(!student.canManageEvents() && admin.canManageEvents(), "polymorphic roles differ");
        check(new UserRepository(dir.resolve("users.txt")).find("admin").canManageEvents(), "roles survive restart");
        EventRepository clean=new EventRepository(dir.resolve("clean.txt"));
        SavedEventRepository saved=new SavedEventRepository(dir.resolve("saved.txt"));
        EventService service=new EventService(clean, users, saved);
        try {service.add(student,event("no", "Denied"));throw new AssertionError("student wrote event");}
        catch(SecurityException expected) {check(clean.all().length==0,"student cannot add records");}
        try {service.add(new Admin("student","","UTC"),event("spoof", "Denied"));throw new AssertionError("forged role accepted");}
        catch(SecurityException expected) {check(clean.all().length==0,"stored role overrides caller-provided role");}
        service.add(admin,event("yes", "Authorized")); service.save(student,"yes");
        check(service.saved(student).length==1 && service.saved(admin).length==0,"saved records scoped to user");
        check(new SavedEventRepository(dir.resolve("saved.txt")).ids("student").length==1,"saved records persist");
        service.preferences(student,"technology","Europe/London");
        check(new UserRepository(dir.resolve("users.txt")).find("student").zone().equals("Europe/London"),"preferences persist");
        check(Math.abs(LocationService.distanceKm(0,0,0,1)-111.195)<0.01,"Haversine known one-degree distance");
        SearchCriteria criteria=new SearchCriteria(Instant.parse("2026-12-01T00:00:00Z"),Instant.parse("2026-12-02T00:00:00Z"),"","",3.12,101.65,5.0,false);
        check(service.search(criteria).length==1,"date and radius search includes matching event");
        check(service.search(new SearchCriteria(criteria.from(),criteria.to(),"","",3.12,101.65,5.0,true)).length==0,"unknown price is not free");
        check(FreeTimeMatcher.match(clean.all(), criteria,Instant.parse("2026-12-01T03:00:00Z"),Instant.parse("2026-12-01T05:00:00Z")).length==1,"free-time overlap qualifies");
        check(FreeTimeMatcher.match(clean.all(), criteria,Instant.parse("2026-12-01T04:00:00Z"),Instant.parse("2026-12-01T05:00:00Z")).length==0,"touching time boundaries do not overlap");
        String report=new ReportManager(dir.resolve("reports")).generate(admin,clean.all());
        check(Files.readString(Path.of(report)).contains("Authorized"),"admin generates readable text report");
        try {new ReportManager(dir).generate(student,clean.all());throw new AssertionError("student report");}
        catch(SecurityException expected){check(true,"student report denied");}
        String escaped="quote \" backslash \\ newline\n\u5b66\u751f \ud83d\ude00";
        check(Json.parse(Json.quote(escaped)).string().equals(escaped),"JSON escape and Unicode round trip");
        check(Json.parse("{\"choices\":[{\"message\":{\"content\":\"a\\n\\u5b66\\\"\\\\\"}}]}").get("choices").at(0).get("message").get("content").string().equals("a\n\u5b66\"\\"),"nested AI JSON extraction");
        try{Json.parse("{\"x\":1,\"x\":2}");throw new AssertionError("ambiguous JSON");}
        catch(IllegalArgumentException expected){check(true,"duplicate JSON keys rejected");}
        ConfigManager config=new ConfigManager(dir.resolve("missing-config.txt"));
        AIHelper helper=new AIHelper(config);
        try{helper.ask("test");throw new AssertionError("missing key accepted");}
        catch(AIServiceException expected){check(true,"missing credentials produce custom exception");}
        RecommendationEngine engine=new RecommendationEngine();
        RecommendationService recommendations=new RecommendationService(engine,helper,dir.resolve("ai_log.txt"));
        RecommendationService.Result fallback=recommendations.recommend(student,clean.all(),criteria,"Suggest an event");
        check(!fallback.aiGenerated()&&fallback.message().contains("unavailable")&&fallback.events().length==1,"AI failure retains deterministic candidates");
        check(!Files.exists(dir.resolve("ai_log.txt")),"fallback is not logged as an AI reply");
        com.sun.net.httpserver.HttpServer provider=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        provider.createContext("/chat",exchange->{
            String body=new String(exchange.getRequestBody().readAllBytes(),java.nio.charset.StandardCharsets.UTF_8);
            String reply=body.contains("BAD_JSON")?"{bad":body.contains("MISSING_CONTENT")?"{\"choices\":[]}":"{\"choices\":[{\"message\":{\"content\":"+Json.quote(escaped)+"}}]}";
            byte[] response=(body.contains("FAIL_HTTP")?"error":reply).getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(body.contains("FAIL_HTTP")?429:200,response.length);exchange.getResponseBody().write(response);exchange.close();
        });provider.start();
        try{
            Path aiConfig=dir.resolve("config.txt");
            Files.writeString(aiConfig,"ai.endpoint=http://127.0.0.1:"+provider.getAddress().getPort()+"/chat\nai.key=test-local-only\nai.model=test\n");
            AIHelper local=new AIHelper(new ConfigManager(aiConfig));
            check(local.ask("hello").equals(escaped),"real HttpURLConnection request extracts response");
            try{local.ask("FAIL_HTTP");throw new AssertionError("HTTP error ignored");}catch(AIServiceException expected){check(true,"non-2xx becomes AIServiceException");}
            for(String invalid:new String[]{"BAD_JSON","MISSING_CONTENT"}){
                try{local.ask(invalid);throw new AssertionError("bad AI response accepted");}catch(AIServiceException expected){check(true,"AI invalid response fallback: "+invalid);}
            }
            RecommendationService.Result generated=new RecommendationService(engine,local,dir.resolve("ai_log.txt")).recommend(student,clean.all(),criteria,"help");
            check(generated.aiGenerated()&&Files.readString(dir.resolve("ai_log.txt")).contains("\\n"),"displayable AI reply logged with escaping");
            Path invalidLog=Files.createDirectory(dir.resolve("log-directory"));
            RecommendationService.Result logFailure=new RecommendationService(engine,local,invalidLog).recommend(student,clean.all(),criteria,"help");
            check(!logFailure.aiGenerated()&&!logFailure.message().contains(escaped),"logging failure withholds generated text");
        }finally{provider.stop(0);}
        try{new AIHelper(new ConfigManager(dir.resolve("config.txt"))).ask("offline");throw new AssertionError("network failure ignored");}
        catch(AIServiceException expected){check(true,"connection failure becomes AIServiceException");}
        Application app=new Application(dir.resolve("app"),dir.resolve("absent.txt"));
        java.io.ByteArrayOutputStream consoleOutput=new java.io.ByteArrayOutputStream();
        new ConsoleMenu(app,new java.util.Scanner("nonsense\n1\nbad\n1\n0\n0\n"),new java.io.PrintStream(consoleOutput)).run();
        check(consoleOutput.toString().contains("DEMO")&&consoleOutput.toString().contains("Invalid"),"Scanner menu survives invalid input and exits");
        java.io.ByteArrayOutputStream interactiveOutput=new java.io.ByteArrayOutputStream();
        int[] reads={0};
        Readable interactive=buffer->{
            int step=reads[0]++;if(step>=3)return -1;
            String output=interactiveOutput.toString();
            if(step==0&&!output.contains("1 Student demo"))throw new AssertionError("top-level prompt must precede blocking read");
            if(step==1&&!output.contains("STUDENT: 1 Browse"))throw new AssertionError("role prompt must precede blocking read");
            String line=step==0?"1\n":"0\n";buffer.put(line);return line.length();
        };
        new ConsoleMenu(app,new java.util.Scanner(interactive),new java.io.PrintStream(interactiveOutput)).run();
        check(true,"interactive menus display before blocking input");
        try(WebServer web=new WebServer(app,0)){
            web.start();String base="http://127.0.0.1:"+web.port();
            java.net.http.HttpClient client=java.net.http.HttpClient.newHttpClient();
            check(request(client,base,"/api/health","GET","",null).statusCode()==200,"health endpoint works without credentials");
            check(request(client,base,"/api/health","GET","",null).body().contains("\"ai\":\"NOT_CONFIGURED\""),"health honestly reports missing AI config");
            java.net.http.HttpRequest crossOrigin=java.net.http.HttpRequest.newBuilder(java.net.URI.create(base+"/api/saved")).header("Origin","https://untrusted.invalid").header("Authorization","Bearer "+web.studentToken()).GET().build();
            check(client.send(crossOrigin,java.net.http.HttpResponse.BodyHandlers.ofString()).statusCode()==403,"cross-origin request denied even with token");
            check(request(client,base,"/api/admin/report","GET","",null).statusCode()==401,"unauthenticated admin denied");
            check(request(client,base,"/api/admin/report","GET","",web.studentToken()).statusCode()==403,"student API report denied");
            String adminToken=web.adminToken();
            check(request(client,base,"/api/admin/report","GET","",adminToken).body().contains("HelloCommunity"),"admin API downloads report");
            check(request(client,base,"/api/saved","POST","{\"id\":\"demo-1\"}",web.studentToken()).statusCode()==200,"API saves event");
            check(request(client,base,"/api/saved","GET","",web.studentToken()).body().contains("demo-1"),"API reads scoped saved event");
            check(request(client,base,"/api/saved","GET","",adminToken).body().equals("[]"),"API other user cannot see saved record");
            check(request(client,base,"/api/preferences","PUT","{\"interests\":\"education\",\"zone\":\"Asia/Kuala_Lumpur\"}",web.studentToken()).statusCode()==200,"API preferences update");
            check(request(client,base,"/api/events?lat=NaN&lon=0&radiusKm=5","GET","",null).statusCode()==400,"API rejects NaN coordinates");
            check(request(client,base,"/api/preferences","PUT","{",web.studentToken()).statusCode()==400,"malformed API JSON rejected");
            check(request(client,base,"/api/ai/ask","POST","{\"question\":\"nearby\"}",web.studentToken()).body().contains("unavailable"),"credential-free API AI fallback");
            check(request(client,base,"/api/ai/ask","POST","x".repeat(33000),web.studentToken()).statusCode()==413,"oversized API body rejected");
            Instant later=Instant.now().plusSeconds(40*86400L);
            Event future=new Event("future","Future event","LOCAL_ADMIN","","","",later,later.plusSeconds(3600),"UTC","","",null,null,false,"education",0.0,"MYR","",Instant.now(),false);
            check(request(client,base,"/api/admin/events","POST",ApiCodec.event(future),adminToken).statusCode()==200,"admin API creates validated record");
            check(request(client,base,"/api/free-time","POST","{\"from\":"+Json.quote(later.toString())+",\"to\":"+Json.quote(later.plusSeconds(7200).toString())+"}",web.studentToken()).body().contains("future"),"free-time body range works beyond default radar window");
            check(request(client,base,"/api/admin/events","PUT",ApiCodec.event(future.withTitle("Changed by API")),adminToken).statusCode()==200,"admin API updates record");
            check(request(client,base,"/api/events/future","GET","",null).body().contains("Changed by API"),"API update visible in details");
            check(request(client,base,"/api/admin/events","DELETE","{\"id\":\"future\"}",adminToken).statusCode()==200,"admin API deletes record");
            check(request(client,base,"/api/events/future","GET","",null).statusCode()==404,"deleted API record absent");
        }
        check(new EventDeduplicator().unique(new Event[]{event("a","Same event"),event("b","Same event")}).length==1,"duplicate title/date/venue collapsed");
        check(new EventDeduplicator().provenance(event("a","Same event"),new Event[]{event("a","Same event"),event("b","Same event")}).length==2,"duplicate source records retained as provenance");
        SearchCriteria dst=SearchCriteria.upcoming(Clock.fixed(Instant.parse("2026-03-07T17:00:00Z"),ZoneOffset.UTC),"America/New_York",7);
        check(dst.to().equals(Instant.parse("2026-03-14T04:00:00Z")),"calendar radar end respects daylight saving boundary");
        SearchCriteria malaysia=SearchCriteria.upcoming(Clock.fixed(Instant.parse("2026-11-17T16:00:00Z"),ZoneOffset.UTC),"Asia/Kuala_Lumpur",14);
        check(malaysia.to().equals(Instant.parse("2026-12-01T16:00:00Z")),"Malaysian midnight starts correct calendar window");
        Event unverified=new Event("unverified","Unknown position","DEMO_FIXTURE","","","",criteria.from().plusSeconds(3600),criteria.from().plusSeconds(7200),"UTC","","",3.12,101.65,false,"education",0.0,"MYR","",criteria.from(),false);
        check(!criteria.matches(unverified),"unverified coordinates fail radius filter");
        Event unknownEnd=new Event("unknown-end","Unknown duration","DEMO_FIXTURE","","","",criteria.from().plusSeconds(3600),null,"UTC","","",3.12,101.65,true,"education",0.0,"MYR","",criteria.from(),false);
        check(FreeTimeMatcher.match(new Event[]{unknownEnd},criteria,criteria.from(),criteria.to()).length==0,"unknown duration excluded from confirmed overlap");
        Event cancelled=new Event("cancelled","Same event","DEMO_FIXTURE","","","",criteria.from().plusSeconds(3600),criteria.from().plusSeconds(7200),"UTC","Shared venue","",3.12,101.65,true,"education",0.0,"MYR","",criteria.from(),true);
        Event active=new Event("active","Same event","DEMO_FIXTURE","","","",cancelled.start(),cancelled.end(),"UTC","Shared venue","",3.12,101.65,true,"education",0.0,"MYR","",criteria.from(),false);
        check(new RecommendationEngine().rank(student,new Event[]{cancelled,active},criteria).length==1,"cancelled duplicate cannot hide valid recommendation");
        check(FreeTimeMatcher.match(new Event[]{cancelled,active},criteria,criteria.from(),criteria.to()).length==1,"cancelled duplicate cannot hide valid free-time match");
        EventRepository concurrent=new EventRepository(dir.resolve("concurrent.txt"));
        Thread[] writers=new Thread[4];Throwable[] failures=new Throwable[4];
        for(int t=0;t<4;t++){final int writer=t;writers[t]=new Thread(()->{try{for(int i=0;i<8;i++)concurrent.add(event("w"+writer+"_"+i,"Concurrent "+writer+"/"+i));}catch(Throwable failure){failures[writer]=failure;}});writers[t].start();}
        for(Thread writer:writers)writer.join();for(Throwable failure:failures)if(failure!=null)throw new AssertionError("Concurrent writer",failure);
        check(new EventRepository(dir.resolve("concurrent.txt")).all().length==32,"concurrent writes survive restart without lost updates");
        app.close();
        try(Application restarted=new Application(dir.resolve("app"),dir.resolve("absent.txt"))){check(restarted.events.saved(restarted.users.find("student")).length==1,"application restart retains saved workflow");}
        com.sun.net.httpserver.HttpServer lumaMock=com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("127.0.0.1",0),0);
        int[] lumaHits={0};
        lumaMock.createContext("/luma",exchange->{
            lumaHits[0]++;
            byte[] resp="{\"events\":[{\"id\":\"luma-1\",\"title\":\"Daily Cached Luma\",\"start\":\"2026-12-01T10:00:00Z\",\"lat\":\"3.12\",\"lon\":\"101.65\"}]}".getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200,resp.length);exchange.getResponseBody().write(resp);exchange.close();
        });lumaMock.start();
        try{
            Path lumaConfig=dir.resolve("luma-config.txt"),lumaCache=dir.resolve("luma_cache.txt");
            Files.writeString(lumaConfig,"luma.endpoint=http://127.0.0.1:"+lumaMock.getAddress().getPort()+"/luma\nluma.key=local-test\n");
            LumaAdapter firstUser=new LumaAdapter(new ConfigManager(lumaConfig),lumaCache);
            check(firstUser.fetch("3.12","101.65","10").length==1&&lumaHits[0]==1,"Luma adapter fetches live once per day");
            check(firstUser.fetch("3.12","101.65","10").length==1&&lumaHits[0]==1,"Luma adapter serves repeat call from daily cache");
            LumaAdapter secondUser=new LumaAdapter(new ConfigManager(lumaConfig),lumaCache);
            check(secondUser.fetch("5.41","100.33","50").length==1&&lumaHits[0]==1,"Luma persistent cache shares one daily call across all users");
        }finally{lumaMock.stop(0);}
        System.out.println("TOTAL " + passed + " checks passed");
    }
    static java.net.http.HttpResponse<String> request(java.net.http.HttpClient client,String base,String path,String method,String body,String token)throws Exception{
        java.net.http.HttpRequest.Builder b=java.net.http.HttpRequest.newBuilder(java.net.URI.create(base+path)).method(method,body.isEmpty()?java.net.http.HttpRequest.BodyPublishers.noBody():java.net.http.HttpRequest.BodyPublishers.ofString(body));
        if(token!=null)b.header("Authorization","Bearer "+token);if(!body.isEmpty())b.header("Content-Type","application/json");
        return client.send(b.build(),java.net.http.HttpResponse.BodyHandlers.ofString());
    }
}

