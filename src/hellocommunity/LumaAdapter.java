package hellocommunity;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.*;

/** Luma MCP event adapter with shared persistent 1-call-per-day local cache across all users. */
public final class LumaAdapter {
    private static final ZoneId CACHE_ZONE = ZoneId.of("Asia/Kuala_Lumpur");
    private final ConfigManager config;
    private final Path cacheFile;
    private String cachedDate;
    private Event[] cachedEvents;
    public LumaAdapter(ConfigManager config){this(config,null);}
    public LumaAdapter(ConfigManager config,Path cacheFile){this.config=config;this.cacheFile=cacheFile;}
    public String status(){
        String endpoint=config.get("luma.endpoint","");
        String key=config.get("luma.key","");
        return endpoint.isBlank()||key.isBlank()?"NOT_CONFIGURED":"LIVE_UNVERIFIED";
    }
    /** Return today's cached Luma events if already fetched today; otherwise make at most one live call per day. */
    public synchronized Event[] fetch(String lat,String lon,String radiusKm) throws IOException {
        String today=LocalDate.now(CACHE_ZONE).toString();
        loadCache();
        if(today.equals(cachedDate)&&cachedEvents!=null)return cachedEvents.clone();
        String endpoint=config.get("luma.endpoint","");
        String key=config.get("luma.key","");
        if(endpoint.isBlank()||key.isBlank())return new Event[0];
        URI uri=URI.create(endpoint+"?lat="+URLEncoder.encode(lat,StandardCharsets.UTF_8)
            +"&lon="+URLEncoder.encode(lon,StandardCharsets.UTF_8)
            +"&radiusKm="+URLEncoder.encode(radiusKm,StandardCharsets.UTF_8));
        HttpURLConnection connection=(HttpURLConnection)uri.toURL().openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(5000);connection.setReadTimeout(10000);
        connection.setRequestProperty("Authorization","Bearer "+key);
        connection.setRequestProperty("Accept","application/json");
        int status=connection.getResponseCode();
        if(status<200||status>=300)throw new IOException("Luma MCP returned HTTP "+status);
        String body;
        try(InputStream input=connection.getInputStream()){
            byte[] bytes=input.readNBytes(262145);if(bytes.length>262144)throw new IOException("Luma response too large");
            body=new String(bytes,StandardCharsets.UTF_8);
        }
        Event[] fetched=parseEvents(body);
        saveCache(today,fetched);
        return fetched;
    }
    private void loadCache(){
        if(cachedDate!=null||cacheFile==null||!Files.exists(cacheFile))return;
        try(BufferedReader reader=Files.newBufferedReader(cacheFile,StandardCharsets.UTF_8)){
            if(!"LUMA_CACHE_V1".equals(reader.readLine()))return;
            String date=reader.readLine();
            if(date==null||date.isBlank())return;
            Event[] buffer=new Event[16];int count=0;String line;
            while((line=reader.readLine())!=null){
                if(line.isBlank())continue;
                if(count==buffer.length){Event[] next=new Event[count*2];System.arraycopy(buffer,0,next,0,count);buffer=next;}
                buffer[count++]=EventRepository.parse(line);
            }
            Event[] exact=new Event[count];System.arraycopy(buffer,0,exact,0,count);
            cachedDate=date.trim();cachedEvents=exact;
        }catch(IOException|RuntimeException ignored){cachedDate=null;cachedEvents=null;}
    }
    private void saveCache(String date,Event[] events) throws IOException {
        cachedDate=date;cachedEvents=events.clone();
        if(cacheFile==null)return;
        StringBuilder data=new StringBuilder("LUMA_CACHE_V1\n").append(date).append('\n');
        for(Event e:events)data.append(EventRepository.format(e)).append('\n');
        FileManager.write(cacheFile,data.toString());
    }
    private Event[] parseEvents(String body){
        try{
            Json.Value root=Json.parse(body);
            Json.Value arr=root.get("events");
            if(!arr.isArray())return new Event[0];
            Event[] out=new Event[arr.size()];int count=0;
            for(int i=0;i<arr.size();i++){
                Json.Value item=arr.at(i);
                String id=item.get("id").stringOr("luma-"+i);
                String title=item.get("title").stringOr("Luma event");
                String start=item.get("start").stringOr("");
                String end=item.get("end").stringOr("");
                String desc=item.get("description").stringOr("");
                if(start.isBlank())continue;
                Instant s=Instant.parse(start);Instant e=end.isBlank()?null:Instant.parse(end);
                Double la=coord(item.get("lat")),lo=coord(item.get("lon"));
                if((la==null)!=(lo==null)){la=null;lo=null;}
                out[count++]=new Event(id,title,"LUMA",item.get("url").stringOr(""),item.get("organizer").stringOr(""),desc,s,e,"Asia/Kuala_Lumpur",item.get("venue").stringOr(""),item.get("address").stringOr(""),la,lo,la!=null&&lo!=null,"community",item.get("price").isNull()?null:item.get("price").number(),item.get("currency").stringOr(""),item.get("registrationUrl").stringOr(""),Instant.now(),false);
            }
            Event[] exact=new Event[count];System.arraycopy(out,0,exact,0,count);return exact;
        }catch(RuntimeException e){return new Event[0];}
    }
    private static Double coord(Json.Value v){
        if(v.isNull())return null;
        try{return Double.valueOf(v.string());}catch(RuntimeException ignored){}
        try{return v.number();}catch(RuntimeException ignored){return null;}
    }
}
