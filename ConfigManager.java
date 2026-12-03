package hellocommunity;

import java.io.*;
import java.nio.file.*;

/** Simple UTF-8 key=value configuration in arrays; keys never appear in diagnostics. */
public final class ConfigManager {
    private final String[] keys=new String[64], values=new String[64];
    private int count;
    public ConfigManager(Path path)throws IOException{
        if(!Files.exists(path))return;
        try(BufferedReader reader=Files.newBufferedReader(path)){
            String line;
            while((line=reader.readLine())!=null){
                if(line.isBlank()||line.stripLeading().startsWith("#"))continue;
                int separator=line.indexOf('=');if(separator<1||count==keys.length)throw new IOException("Invalid configuration");
                String key=line.substring(0,separator).trim();
                for(int i=0;i<count;i++)if(keys[i].equals(key))throw new IOException("Duplicate configuration setting");
                keys[count]=key;values[count++]=line.substring(separator+1).trim();
            }
        }
    }
    public String get(String key,String fallback){for(int i=0;i<count;i++)if(keys[i].equals(key))return values[i];return fallback;}
}

