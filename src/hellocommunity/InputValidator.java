package hellocommunity;

/** Shared strict validation for console, files and HTTP inputs. */
public final class InputValidator {
    private InputValidator() { }
    /** Accept bounded text, retaining newlines in descriptions. */
    public static String text(String value, int max, boolean required) {
        if (value == null || value.length() > max || (required && value.isBlank()) || value.indexOf('\0') >= 0)
            throw new IllegalArgumentException("Invalid text (maximum " + max + " characters)");
        return value;
    }
    /** IDs are safe stable identifiers, never filesystem paths. */
    public static String id(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_-]{1,80}")) throw new IllegalArgumentException("Invalid ID");
        return value;
    }
    /** Reject NaN, infinity and coordinates outside Earth. */
    public static void coordinates(double lat, double lon) {
        if (!Double.isFinite(lat) || !Double.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180)
            throw new IllegalArgumentException("Invalid coordinates");
    }
    /** Only public HTTP(S) links can be displayed as event sources. */
    public static String url(String value) {
        text(value, 2048, false);
        if (!value.isEmpty()) {
            java.net.URI uri = java.net.URI.create(value);
            if (!("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
                    || uri.getHost()==null || uri.getUserInfo()!=null) throw new IllegalArgumentException("Invalid URL");
        }
        return value;
    }
}

