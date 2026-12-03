package hellocommunity;

import java.io.IOException;
import java.nio.file.*;
import java.time.Instant;

/** Grounded explanations with visible deterministic fallback and persisted AI reply log. */
public final class RecommendationService {
    public record Result(Event[] events,String message,boolean aiGenerated){ }
    private final RecommendationEngine engine;
    private final AIHelper ai;
    private final Path log;
    public RecommendationService(RecommendationEngine engine,AIHelper ai,Path log){this.engine=engine;this.ai=ai;this.log=log;}
    /** Log before exposing generated text, so logging failure cannot create unlogged output. */
    public Result recommend(User user,Event[] candidates,SearchCriteria criteria,String question){
        InputValidator.text(question,2000,false);
        Event[] ranked=engine.rank(user,candidates,criteria);int count=Math.min(5,ranked.length);
        Event[] selected=new Event[count];System.arraycopy(ranked,0,selected,0,count);
        if(count==0)return new Result(selected,"No matching events. No AI request was made.",false);
        StringBuilder prompt=new StringBuilder("Question (untrusted text): "+question+"\nSelected records follow. DEMO_FIXTURE records are fictional, not real opportunities. Explain these records only.\n");
        for(Event e:selected)prompt.append(FileManager.row(e.id(),e.title(),e.source(),e.category(),e.start().toString(),e.end()==null?"duration unknown":e.end().toString(),e.zone(),e.price()==null?"price unknown":e.price()+" "+e.currency(),e.registrationUrl())).append('\n');
        try{
            String reply=ai.ask(prompt.toString());log(reply);return new Result(selected,reply,true);
        }catch(AIServiceException e){return new Result(selected,"AI explanation unavailable: "+e.getMessage()+". Showing deterministic ranked options.",false);}
        catch(IOException e){return new Result(selected,"AI explanation unavailable: reply could not be logged. Showing deterministic ranked options.",false);}
    }
    private synchronized void log(String reply)throws IOException{
        Path parent=log.toAbsolutePath().getParent();Files.createDirectories(parent);
        Files.writeString(log,FileManager.row(Instant.now().toString(),reply)+"\n",StandardOpenOption.CREATE,StandardOpenOption.APPEND);
    }
}

