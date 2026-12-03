package hellocommunity;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.time.*;

/** Tavily search adapter. Queries Tavily for event discovery and on-demand event enrichment. */
public final class TavilyAdapter {
    private final ConfigManager config;
    public TavilyAdapter(ConfigManager config){this.config=config;}
    public String status(){
        String endpoint=config.get("tavily.endpoint","");
        String key=config.get("tavily.key","");
        return endpoint.isBlank()||key.isBlank()?"NOT_CONFIGURED":"LIVE_UNVERIFIED";
    }
    /** Search for events. Returns empty array if not configured or on error. */
    public Event[] search(String query,String lat,String lon,String radiusKm) throws IOException {
        String key=config.get("tavily.key","");
        if(config.get("tavily.endpoint","").isBlank()||key.isBlank())return new Event[0];
        String q=query;
        String lower=q.toLowerCase();
        if(!lower.contains("kuala lumpur")&&!lower.contains("malaysia")&&!lower.contains("kl")&&!lower.contains("um ")){
            q=q+" in Kuala Lumpur Malaysia";
        }
        String body="{\"api_key\":"+Json.quote(key)+",\"query\":"+Json.quote(q)+",\"search_depth\":\"basic\",\"max_results\":10}";
        return parseEvents(postSearch(body));
    }
    /** On-demand real-time web insights for a single event (summary + external sources). */
    public String enrichJson(Event event) throws IOException {
        String key=config.get("tavily.key","");
        if(config.get("tavily.endpoint","").isBlank()||key.isBlank())throw new IOException("Tavily not configured");
        StringBuilder q=new StringBuilder(event.title());
        if(!event.organizer().isBlank())q.append(' ').append(event.organizer());
        if(!event.venue().isBlank())q.append(' ').append(event.venue());
        q.append(" registration eligibility speakers prizes");
        String trimmed=q.toString();if(trimmed.length()>300)trimmed=trimmed.substring(0,300);
        String body="{\"api_key\":"+Json.quote(key)+",\"query\":"+Json.quote(trimmed)+",\"search_depth\":\"basic\",\"include_answer\":true,\"max_results\":4}";
        return formatInsights(postSearch(body));
    }
    private String postSearch(String body) throws IOException {
        String endpoint=config.get("tavily.endpoint",""),key=config.get("tavily.key","");
        URI uri=URI.create(endpoint);
        HttpURLConnection connection=(HttpURLConnection)uri.toURL().openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(5000);connection.setReadTimeout(12000);
        connection.setDoOutput(true);
        connection.setRequestProperty("Authorization","Bearer "+key);
        connection.setRequestProperty("Content-Type","application/json; charset=utf-8");
        connection.setRequestProperty("Accept","application/json");
        byte[] bytes=body.getBytes(StandardCharsets.UTF_8);connection.setFixedLengthStreamingMode(bytes.length);
        try(OutputStream output=connection.getOutputStream()){output.write(bytes);}
        int status=connection.getResponseCode();
        if(status<200||status>=300)throw new IOException("Tavily MCP returned HTTP "+status);
        try(InputStream input=connection.getInputStream()){
            byte[] b=input.readNBytes(262145);if(b.length>262144)throw new IOException("Tavily response too large");
            return new String(b,StandardCharsets.UTF_8);
        }
    }
    private String formatInsights(String resp) throws IOException {
        try{
            Json.Value root=Json.parse(resp);
            String answer=clip(root.get("answer").stringOr(""),1200);
            Json.Value results=root.get("results");
            StringBuilder sources=new StringBuilder("[");
            if(results.isArray()){
                int limit=Math.min(4,results.size());
                for(int i=0;i<limit;i++){
                    Json.Value item=results.at(i);
                    if(i>0)sources.append(',');
                    sources.append("{\"title\":").append(Json.quote(clip(item.get("title").stringOr("Source"),200)))
                        .append(",\"url\":").append(Json.quote(item.get("url").stringOr("")))
                        .append(",\"snippet\":").append(Json.quote(clip(item.get("content").stringOr(""),320))).append('}');
                }
            }
            sources.append(']');
            return "{\"summary\":"+Json.quote(answer)+",\"sources\":"+sources+"}";
        }catch(RuntimeException e){throw new IOException("Invalid Tavily response");}
    }
    private static String clip(String s,int max){String t=s.replaceAll("\\s+"," ").trim();return t.length()<=max?t:t.substring(0,max-1)+"…";}
    private Event[] parseEvents(String body){
        try{
            Json.Value root=Json.parse(body);
            Json.Value arr=root.get("results");
            if(!arr.isArray())return new Event[0];
            Event[] out=new Event[arr.size()];int count=0;
            Instant now=Instant.now();
            for(int i=0;i<arr.size();i++){
                Json.Value item=arr.at(i);
                String title=item.get("title").stringOr("Tavily event");
                String url=item.get("url").stringOr("");
                String content=item.get("content").stringOr("");
                String id="tavily-"+Math.abs((url+title).hashCode());
                Instant start=now.plusSeconds(86400L*(i+1));
                out[count++]=new Event(id,title,"TAVILY",url,"",content,start,null,"Asia/Kuala_Lumpur","","",null,null,false,"community",null,"","",now,false);
            }
            Event[] exact=new Event[count];System.arraycopy(out,0,exact,0,count);return exact;
        }catch(RuntimeException e){return new Event[0];}
    }
}
