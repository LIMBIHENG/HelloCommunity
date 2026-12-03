package hellocommunity;

/** Checked boundary for missing configuration, failed transport or malformed AI replies. */
public final class AIServiceException extends Exception {
    private static final long serialVersionUID=1L;
    public AIServiceException(String message){super(message);}
}

