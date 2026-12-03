package hellocommunity;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;

/** UTF-8 escaped tab-separated rows and replace-on-success writes. */
public final class FileManager {
    private FileManager() { }
    /** Escape delimiters and control characters so one record occupies one line. */
    public static String encode(String value) {
        return value.replace("\\", "\\\\").replace("\t", "\\t").replace("\r", "\\r").replace("\n", "\\n");
    }
    /** Strict decoding rejects corrupt/unknown escape sequences. */
    public static String decode(String value) {
        StringBuilder out=new StringBuilder();
        for(int i=0;i<value.length();i++) {
            char c=value.charAt(i);
            if(c=='\\') {
                if(++i==value.length()) throw new IllegalArgumentException("Truncated escape");
                c=switch(value.charAt(i)) {case 't' -> '\t'; case 'r' -> '\r'; case 'n' -> '\n'; case '\\' -> '\\'; default -> throw new IllegalArgumentException("Unknown escape");};
            }
            out.append(c);
        }
        return out.toString();
    }
    /** Assemble a row using arrays, preserving empty fields. */
    public static String row(String... fields) {
        StringBuilder out=new StringBuilder();
        for(int i=0;i<fields.length;i++) { if(i>0) out.append('\t'); out.append(encode(fields[i])); }
        return out.toString();
    }
    /** Parse exact schema width; no forgiving partial records. */
    public static String[] fields(String line, int count) {
        String[] fields=line.split("\t",-1);
        if(fields.length!=count) throw new IllegalArgumentException("Wrong field count");
        for(int i=0;i<count;i++) fields[i]=decode(fields[i]);
        return fields;
    }
    /** Atomic rename where supported; a failed write leaves the prior file intact. */
    public static void write(Path path, String contents) throws IOException {
        Path absolute=path.toAbsolutePath(); Files.createDirectories(absolute.getParent());
        Path temp=Files.createTempFile(absolute.getParent(),"hellocommunity-", ".tmp");
        try {
            Files.writeString(temp, contents, StandardCharsets.UTF_8);
            try { Files.move(temp,absolute,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING); }
            catch(AtomicMoveNotSupportedException | AccessDeniedException e) {
                try {
                    Files.move(temp,absolute,StandardCopyOption.REPLACE_EXISTING);
                } catch(AccessDeniedException e2) {
                    Files.copy(temp, absolute, StandardCopyOption.REPLACE_EXISTING);
                    Files.deleteIfExists(temp);
                }
            }
        } finally { Files.deleteIfExists(temp); }
    }
}

