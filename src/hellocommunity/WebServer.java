package hellocommunity;

import com.sun.net.httpserver.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.SecureRandom;
import java.time.*;
import java.util.HexFormat;
import java.util.concurrent.*;

/** Local-only demo HTTP API with ephemeral bearer capabilities and same-origin checks. */
public final class WebServer implements AutoCloseable {
    private final Application app;
    private final HttpServer server;
    private final ExecutorService executor;
    private final String studentToken=token(),adminToken=token();
    private final StaticFiles staticFiles=new StaticFiles(Path.of("web"));
    private long lastRefresh;
    public WebServer(Application app,int port)throws IOException{
        this.app=app;server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),32);
        executor=new ThreadPoolExecutor(4,4,0,TimeUnit.SECONDS,new ArrayBlockingQueue<>(64),new ThreadPoolExecutor.AbortPolicy());
        server.setExecutor(executor);server.createContext("/",this::handle);
    }
    private static String token(){byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);return HexFormat.of().formatHex(bytes);}
    public String studentToken(){return studentToken;}
    public String adminToken(){return adminToken;}
    public int port(){return server.getAddress().getPort();}
    public void start(){server.start();}
    @Override public void close(){server.stop(0);executor.shutdownNow();}
    private static final class ApiError extends RuntimeException{
        private static final long serialVersionUID=1L;final int status;
        ApiError(int status,String message){super(message);this.status=status;}
    }
    /** All errors use bounded sanitized JSON; response bodies never include secrets. */
    private void handle(HttpExchange x)throws IOException{
        try{
            String host=x.getRequestHeaders().getFirst("Host"),origin=x.getRequestHeaders().getFirst("Origin");
            if(!("127.0.0.1:"+port()).equals(host)&&!("localhost:"+port()).equals(host))throw new ApiError(403,"Invalid host");
            if(origin!=null&&!origin.equals("http://"+host))throw new ApiError(403,"Cross-origin request denied");
            if(x.getRequestURI().toString().length()>4096)throw new ApiError(414,"URI too long");
            route(x);
        }catch(ApiError e){send(x,e.status,"{\"error\":"+Json.quote(e.getMessage())+"}","application/json");}
        catch(SecurityException e){send(x,403,"{\"error\":\"Administrator required\"}","application/json");}
        catch(IllegalArgumentException|DateTimeException e){send(x,400,"{\"error\":\"Invalid request fields\"}","application/json");}
        catch(IOException e){send(x,500,"{\"error\":\"Local storage or network operation failed\"}","application/json");}
        catch(RuntimeException e){send(x,500,"{\"error\":\"Internal operation failed\"}","application/json");}
        finally{x.close();}
    }
    private User user(HttpExchange x){
        String auth=x.getRequestHeaders().getFirst("Authorization");
        if(auth==null){String cookie=x.getRequestHeaders().getFirst("Cookie");if(cookie!=null)for(String part:cookie.split(";"))if(part.trim().startsWith("hellocommunity_session="))auth="Bearer "+part.trim().substring(23);}
        if(auth!=null&&auth.equals("Bearer "+studentToken))return app.users.find("student");
        if(auth!=null&&auth.equals("Bearer "+adminToken))return app.users.find("admin");
        throw new ApiError(401,"Valid local demo bearer token required");
    }
    private User admin(HttpExchange x){User user=user(x);if(!user.canManageEvents())throw new ApiError(403,"Administrator required");return user;}
    private User optionalUser(HttpExchange x){try{return user(x);}catch(ApiError e){return null;}}
    private void sessionCookie(HttpExchange x,String token){x.getResponseHeaders().set("Set-Cookie","hellocommunity_session="+token+"; Path=/; HttpOnly; SameSite=Strict"+(token.isEmpty()?"; Max-Age=0":""));}
    private void method(HttpExchange x,String expected){if(!x.getRequestMethod().equals(expected))throw new ApiError(405,"Method not allowed");}
    private Json.Value body(HttpExchange x)throws IOException{
        String type=x.getRequestHeaders().getFirst("Content-Type");if(type==null||!type.split(";",2)[0].trim().equalsIgnoreCase("application/json"))throw new ApiError(415,"Use application/json");
        byte[] bytes=x.getRequestBody().readNBytes(32769);if(bytes.length>32768)throw new ApiError(413,"Request body exceeds 32768 bytes");
        return Json.parse(new String(bytes,StandardCharsets.UTF_8));
    }
    private String query(HttpExchange x,String key){
        String query=x.getRequestURI().getRawQuery();if(query==null)return "";String value="";boolean found=false;
        for(String pair:query.split("&")){
            String[] parts=pair.split("=",2);if(URLDecoder.decode(parts[0],StandardCharsets.UTF_8).equals(key)){
                if(found)throw new ApiError(400,"Duplicate query parameter");found=true;value=parts.length==1?"":URLDecoder.decode(parts[1],StandardCharsets.UTF_8);
            }
        }
        return value;
    }
    private Double decimal(String value){return value.isEmpty()?null:Double.valueOf(value);}
    private SearchCriteria criteria(HttpExchange x,User u){
        return criteria(x,u,null,null);
    }
    private SearchCriteria criteria(HttpExchange x,User u,Instant slotFrom,Instant slotTo){
        String zone=u==null?"Asia/Kuala_Lumpur":u.zone(),days=query(x,"days");
        SearchCriteria defaults=SearchCriteria.upcoming(Clock.systemUTC(),zone,days.isEmpty()?14:Integer.parseInt(days));
        if(slotFrom!=null)defaults=new SearchCriteria(slotFrom,slotTo,"","",null,null,null,false);
        String from=query(x,"from"),to=query(x,"to"),free=query(x,"freeOnly");
        String selectedDate=query(x,"date");
        if(slotFrom==null&&!selectedDate.isEmpty()){
            LocalDate date=LocalDate.parse(selectedDate);ZoneId tz=ZoneId.of(zone);
            defaults=new SearchCriteria(date.atStartOfDay(tz).toInstant(),date.plusDays(1).atStartOfDay(tz).toInstant(),"","",null,null,null,false);
        }
        if(!free.isEmpty()&&!free.equals("true")&&!free.equals("false"))throw new IllegalArgumentException("Invalid freeOnly");
        return new SearchCriteria(from.isEmpty()?defaults.from():Instant.parse(from),to.isEmpty()?defaults.to():Instant.parse(to),query(x,"q"),query(x,"category"),decimal(query(x,"lat")),decimal(query(x,"lon")),decimal(query(x,"radiusKm")),free.equals("true"));
    }
    private static String pinColor(String category){return switch(category.toLowerCase()){case "technology"->"#b9a8ff";case "education"->"#79e3db";case "community"->"#f2ce8a";case "arts"->"#b9a8ff";case "sports"->"#79e3db";default->"#a9b8cc";};}
    private void route(HttpExchange x)throws IOException{
        String path=x.getRequestURI().getPath(),verb=x.getRequestMethod();
        if(!path.startsWith("/api/")){if(staticFiles.serve(x,path))return;throw new ApiError(404,"Page not found");}
        if(path.equals("/api/session")){method(x,"GET");json(x,ApiCodec.preferences(user(x)));return;}
        if(path.equals("/api/session/status")){method(x,"GET");User current=optionalUser(x);json(x,current==null?"null":ApiCodec.preferences(current));return;}
        if(path.equals("/api/session/demo")){method(x,"POST");body(x);sessionCookie(x,studentToken);json(x,ApiCodec.preferences(app.users.find("student")));return;}
        if(path.equals("/api/session/admin")){method(x,"POST");String capability=body(x).get("token").string();if(!java.security.MessageDigest.isEqual(capability.getBytes(StandardCharsets.UTF_8),adminToken.getBytes(StandardCharsets.UTF_8)))throw new ApiError(401,"Invalid local administrator token");sessionCookie(x,adminToken);json(x,ApiCodec.preferences(app.users.find("admin")));return;}
        if(path.equals("/api/session/logout")){method(x,"POST");sessionCookie(x,"");json(x,"{\"signedOut\":true}");return;}
        if(path.equals("/api/config")){method(x,"GET");String mapToken=app.config.get("mapbox.publicToken","");if(!mapToken.startsWith("pk."))mapToken="";json(x,"{\"mode\":\"LOCAL_DEMO\",\"mapboxToken\":"+Json.quote(mapToken)+",\"defaultZone\":\"Asia/Kuala_Lumpur\"}");return;}
        if(path.equals("/api/health")){method(x,"GET");String mapToken=app.config.get("mapbox.publicToken","");boolean mapConfigured=mapToken.startsWith("pk.");send(x,200,"{\"status\":\"ok\",\"mode\":\"LOCAL_DEMO\",\"events\":\"DEMO_FIXTURE_OR_LOCAL_ADMIN\",\"luma\":"+Json.quote(app.luma.status())+",\"tavily\":"+Json.quote(app.tavily.status())+",\"mapbox\":"+(mapConfigured?"\"CONFIGURED\"":"\"NOT_CONFIGURED\"")+",\"ai\":"+Json.quote(app.ai.status())+"}","application/json");return;}
        if(path.equals("/api/luma/events")){
            method(x,"GET");User u=optionalUser(x);
            String lat=query(x,"lat"),lon=query(x,"lon"),radius=query(x,"radiusKm");
            if(lat.isEmpty()||lon.isEmpty()){lat="3.139";lon="101.6869";} // Kuala Lumpur default
            if(radius.isEmpty())radius="50";
            Event[] fetched;try{fetched=app.luma.fetch(lat,lon,radius);}catch(IOException e){throw new ApiError(503,"Luma MCP unavailable");}
            json(x,ApiCodec.events(fetched));return;}
        if(path.equals("/api/luma/sync")){
            method(x,"POST");User u=admin(x);
            String lat=query(x,"lat"),lon=query(x,"lon"),radius=query(x,"radiusKm");
            if(lat.isEmpty()||lon.isEmpty()){lat="3.139";lon="101.6869";}
            if(radius.isEmpty())radius="50";
            Event[] fetched;try{fetched=app.luma.fetch(lat,lon,radius);}catch(IOException e){throw new ApiError(503,"Luma MCP unavailable");}
            int added=0;for(Event e:fetched){try{app.events.add(u,e);added++;}catch(IllegalArgumentException ignored){/* duplicate id or conflict; keep local record */}}
            json(x,"{\"synced\":"+added+",\"fetched\":"+fetched.length+"}");return;}
        if(path.equals("/api/tavily/search")){
            method(x,"GET");User u=optionalUser(x);
            String q=query(x,"q");if(q.isEmpty())q="events";
            String lat=query(x,"lat"),lon=query(x,"lon"),radius=query(x,"radiusKm");
            if(lat.isEmpty()||lon.isEmpty()){lat="3.139";lon="101.6869";}
            if(radius.isEmpty())radius="50";
            Event[] fetched;try{fetched=app.tavily.search(q,lat,lon,radius);}catch(IOException e){throw new ApiError(503,"Tavily MCP unavailable");}
            json(x,ApiCodec.events(fetched));return;}
        if(path.equals("/api/globe/pins")){method(x,"GET");SearchCriteria c=criteria(x,optionalUser(x));Event[] pins=app.events.search(c);StringBuilder out=new StringBuilder("[");boolean first=true;for(int i=0;i<pins.length;i++){Event e=pins[i];if(!e.locationVerified()||e.latitude()==null||e.longitude()==null)continue;if(!first)out.append(',');first=false;out.append("{\"id\":"+Json.quote(e.id())+",\"title\":"+Json.quote(e.title())+",\"lat\":"+e.latitude()+",\"lon\":"+e.longitude()+",\"locationVerified\":true,\"category\":"+Json.quote(e.category())+",\"color\":"+Json.quote(pinColor(e.category()))+"}");}out.append(']');json(x,out.toString());return;}
        if(path.equals("/api/events")){method(x,"GET");SearchCriteria c=criteria(x,optionalUser(x));json(x,ApiCodec.events(app.events.search(c),c));return;}
        if(path.equals("/api/rankings")){method(x,"GET");User u=user(x);SearchCriteria c=criteria(x,u);json(x,ApiCodec.events(new RecommendationEngine().rank(u,app.events.all(),c),c));return;}
        if(path.equals("/api/dashboard")){method(x,"GET");User u=optionalUser(x);String days=query(x,"days");int span=days.isEmpty()?14:Integer.parseInt(days);SearchCriteria c=criteria(x,u);json(x,new DashboardService().summary(app.events.search(c),u==null?"Asia/Kuala_Lumpur":u.zone(),Clock.systemUTC(),span));return;}
        if(path.equals("/api/events/refresh")){
            method(x,"POST");admin(x);
            synchronized(this){long now=System.nanoTime();if(lastRefresh!=0&&now-lastRefresh<30_000_000_000L)throw new ApiError(429,"Refresh limited to once per 30 seconds");lastRefresh=now;}
            throw new ApiError(503,"Live event adapters are not configured; existing local records retained");
        }
        if(path.startsWith("/api/events/")){method(x,"GET");String id=path.substring(12);
            if(id.endsWith("/provenance")){id=id.substring(0,id.length()-11);if(app.events.find(id)==null)throw new ApiError(404,"Event not found");json(x,ApiCodec.events(app.events.provenance(id)));return;}
            if(id.endsWith("/insights")){id=id.substring(0,id.length()-9);Event event=app.events.find(id);if(event==null)throw new ApiError(404,"Event not found");try{json(x,app.tavily.enrichJson(event));}catch(IOException e){throw new ApiError(503,"Tavily insights unavailable");}return;}
            Event event=app.events.find(id);if(event==null)throw new ApiError(404,"Event not found");json(x,ApiCodec.event(event));return;}
        if(path.equals("/api/saved")){
            User u=user(x);
            if(verb.equals("GET")){json(x,ApiCodec.events(app.events.saved(u)));return;}
            method(x,"POST");app.events.save(u,body(x).get("id").string());json(x,"{\"saved\":true}");return;
        }
        if(path.startsWith("/api/saved/")){method(x,"DELETE");app.events.unsave(user(x),path.substring(11));json(x,"{\"saved\":false}");return;}
        if(path.equals("/api/preferences")){
            User u=user(x);if(verb.equals("GET")){json(x,ApiCodec.preferences(u));return;}
            method(x,"PUT");Json.Value value=body(x);app.events.preferences(u,value.get("interests").string(),value.get("zone").string());json(x,ApiCodec.preferences(app.users.find(u.id())));return;
        }
        if(path.equals("/api/recommendations")||path.equals("/api/ai/ask")){
            method(x,"POST");User u=user(x);Json.Value value=body(x);
            RecommendationService.Result result=app.recommendations.recommend(u,app.events.all(),criteria(x,u),value.get("question").stringOr("Explain these candidates"));
            json(x,"{\"events\":"+ApiCodec.events(result.events())+",\"aiGenerated\":"+result.aiGenerated()+",\"message\":"+Json.quote(result.message())+"}");return;
        }
        if(path.equals("/api/free-time")){
            method(x,"POST");User u=user(x);Json.Value value=body(x);
            String zone=value.get("zone").stringOr(u.zone());
            Instant from=value.get("localFrom").isNull()?Instant.parse(value.get("from").string()):DashboardService.localInstant(value.get("localFrom").string(),zone);
            Instant to=value.get("localTo").isNull()?Instant.parse(value.get("to").string()):DashboardService.localInstant(value.get("localTo").string(),zone);
            Event[] events=FreeTimeMatcher.match(app.events.all(),criteria(x,u,from,to),from,to);
            json(x,"{\"events\":"+ApiCodec.events(events)+",\"note\":\"Overlap only; unknown durations excluded. Travel time and registration availability are not confirmed.\"}");return;
        }
        if(path.equals("/api/admin/events")){
            User u=admin(x);
            if(verb.equals("GET")){json(x,ApiCodec.events(app.events.all()));return;}
            if(verb.equals("POST")){app.events.add(u,ApiCodec.localEvent(body(x)));json(x,"{\"created\":true}");return;}
            if(verb.equals("PUT")){app.events.update(u,ApiCodec.localEvent(body(x)));json(x,"{\"updated\":true}");return;}
            method(x,"DELETE");app.events.delete(u,body(x).get("id").string());json(x,"{\"deleted\":true}");return;
        }
        if(path.equals("/api/admin/report")){
            method(x,"GET");User u=admin(x);String report=app.reports.generate(u,app.events.all());
            x.getResponseHeaders().set("Content-Disposition","attachment; filename=events-report.txt");send(x,200,Files.readString(Path.of(report)),"text/plain");return;
        }
        throw new ApiError(404,"Endpoint not found");
    }
    private void json(HttpExchange x,String body)throws IOException{send(x,200,body,"application/json");}
    private void send(HttpExchange x,int status,String body,String type)throws IOException{
        byte[] bytes=body.getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type",type+"; charset=utf-8");x.getResponseHeaders().set("Cache-Control","no-store");
        x.getResponseHeaders().set("X-Content-Type-Options","nosniff");x.getResponseHeaders().set("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'");
        x.sendResponseHeaders(status,bytes.length);x.getResponseBody().write(bytes);
    }
}

