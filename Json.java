package hellocommunity;

/** Dependency-free bounded JSON parser using String/char operations and protocol arrays. */
public final class Json {
    private final String source;
    private int position;
    private Json(String source){this.source=source;}
    /** Protocol value, never used as application domain storage. */
    public static final class Value {
        private char type;
        private String text;
        private String[] keys=new String[0];
        private Value[] values=new Value[0];
        private int count;
        private Value(char type,String text){this.type=type;this.text=text;}
        public String string(){if(type!='s')throw new IllegalArgumentException("Expected JSON string");return text;}
        public boolean isNull(){return type=='n';}
        public boolean isArray(){return type=='a';}
        public boolean isObject(){return type=='o';}
        public int size(){if(type!='a'&&type!='o')throw new IllegalArgumentException("Expected JSON container");return count;}
        /** Serialize a bounded parsed protocol value, retaining structural types. */
        public String json(){
            if(type=='s')return quote(text);if(type!='a'&&type!='o')return text;
            StringBuilder out=new StringBuilder(type=='a'?"[":"{");
            for(int i=0;i<count;i++){if(i>0)out.append(',');if(type=='o')out.append(quote(keys[i])).append(':');out.append(values[i].json());}
            return out.append(type=='a'?']':'}').toString();
        }
        public String stringOr(String fallback){return isNull()?fallback:string();}
        public double number(){if(type!='d')throw new IllegalArgumentException("Expected JSON number");double d=Double.parseDouble(text);if(!Double.isFinite(d))throw new IllegalArgumentException("Number out of range");return d;}
        public boolean bool(){if(type!='b')throw new IllegalArgumentException("Expected JSON boolean");return text.equals("true");}
        public Value get(String key){if(type!='o')throw new IllegalArgumentException("Expected JSON object");for(int i=0;i<count;i++)if(keys[i].equals(key))return values[i];return new Value('n',"null");}
        public Value at(int index){if(type!='a'||index<0||index>=count)throw new IllegalArgumentException("Missing JSON array item");return values[index];}
        private void add(String key,Value value){
            if(count>=4096)throw new IllegalArgumentException("JSON container too large");
            for(int i=0;i<count;i++)if(type=='o'&&keys[i].equals(key))throw new IllegalArgumentException("Duplicate JSON key");
            if(count==values.length){int capacity=Math.max(8,count*2);Value[] v=new Value[capacity];String[] k=new String[capacity];System.arraycopy(values,0,v,0,count);System.arraycopy(keys,0,k,0,count);values=v;keys=k;}
            keys[count]=key;values[count++]=value;
        }
    }
    /** Parse an entire document, rejecting trailing data and excessive nesting. */
    public static Value parse(String source){
        if(source==null||source.length()>262144)throw new IllegalArgumentException("JSON size limit");
        Json parser=new Json(source);Value value=parser.value(0);parser.space();if(parser.position!=source.length())throw new IllegalArgumentException("Trailing JSON data");return value;
    }
    private void space(){while(position<source.length()&&" \t\r\n".indexOf(source.charAt(position))>=0)position++;}
    private boolean take(char c){space();if(position<source.length()&&source.charAt(position)==c){position++;return true;}return false;}
    private void expect(char c){if(!take(c))throw new IllegalArgumentException("Invalid JSON punctuation");}
    private Value value(int depth){
        if(depth>32)throw new IllegalArgumentException("JSON nesting limit");space();if(position==source.length())throw new IllegalArgumentException("Truncated JSON");
        char c=source.charAt(position);
        if(c=='"')return new Value('s',readString());
        if(c=='{'||c=='['){position++;boolean object=c=='{';Value result=new Value(object?'o':'a',"");char end=object?'}':']';if(take(end))return result;
            do{String key=object?readString():"";if(object)expect(':');result.add(key,value(depth+1));if(take(end))return result;expect(',');}while(true);
        }
        for(String literal:new String[]{"true","false","null"})if(source.startsWith(literal,position)){position+=literal.length();return new Value(literal.equals("null")?'n':'b',literal);}
        int start=position;while(position<source.length()&&"-+0123456789.eE".indexOf(source.charAt(position))>=0)position++;
        String number=source.substring(start,position);
        if(!number.matches("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?"))throw new IllegalArgumentException("Invalid JSON value");
        return new Value('d',number);
    }
    private String readString(){
        expect('"');StringBuilder result=new StringBuilder();
        while(position<source.length()){
            char c=source.charAt(position++);if(c=='"')return result.toString();if(c<32)throw new IllegalArgumentException("Unescaped JSON control");
            if(c=='\\'){
                if(position==source.length())throw new IllegalArgumentException("Truncated JSON escape");char escaped=source.charAt(position++);
                c=switch(escaped){case '"','\\','/' -> escaped;case 'b' -> '\b';case 'f' -> '\f';case 'n' -> '\n';case 'r' -> '\r';case 't' -> '\t';
                    case 'u' -> {if(position+4>source.length())throw new IllegalArgumentException("Truncated Unicode escape");String hex=source.substring(position,position+4);if(!hex.matches("[0-9a-fA-F]{4}"))throw new IllegalArgumentException("Invalid Unicode escape");position+=4;yield (char)Integer.parseInt(hex,16);}
                    default -> throw new IllegalArgumentException("Invalid JSON escape");};
            }
            result.append(c);
        }
        throw new IllegalArgumentException("Unterminated JSON string");
    }
    /** Quote arbitrary text without permitting JSON injection. */
    public static String quote(String value){
        StringBuilder out=new StringBuilder("\"");
        for(int i=0;i<value.length();i++){
            char c=value.charAt(i);
            switch(c){case '"' -> out.append("\\\"");case '\\' -> out.append("\\\\");case '\n' -> out.append("\\n");case '\r' -> out.append("\\r");case '\t' -> out.append("\\t");
                default -> {if(c<32)out.append(String.format("\\u%04x",(int)c));else out.append(c);}}
        }
        return out.append('"').toString();
    }
}

