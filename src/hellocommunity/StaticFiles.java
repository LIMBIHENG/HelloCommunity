package hellocommunity;

import com.sun.net.httpserver.HttpExchange;
import java.io.*;
import java.nio.file.*;

/** Serve only real files inside the web directory; never expose data or configuration. */
public final class StaticFiles {
    private final Path root;
    public StaticFiles(Path root){this.root=root.toAbsolutePath().normalize();}
    public boolean serve(HttpExchange exchange,String route)throws IOException{
        if(!exchange.getRequestMethod().equals("GET")&&!exchange.getRequestMethod().equals("HEAD"))return false;
        String relative=route.equals("/")?"index.html":route.substring(1);
        Path file=root.resolve(relative).normalize();
        if(!file.startsWith(root)||!Files.isRegularFile(file)||!file.toRealPath().startsWith(root.toRealPath()))return false;
        String name=file.getFileName().toString();
        String type=name.endsWith(".html")?"text/html; charset=utf-8":name.endsWith(".js")?"text/javascript; charset=utf-8":name.endsWith(".css")?"text/css; charset=utf-8":name.endsWith(".svg")?"image/svg+xml":name.endsWith(".png")?"image/png":(name.endsWith(".jpg")||name.endsWith(".jpeg"))?"image/jpeg":name.endsWith(".json")?"application/json":name.endsWith(".woff2")?"font/woff2":null;
        if(type==null)return false;
        exchange.getResponseHeaders().set("Content-Type",type);
        exchange.getResponseHeaders().set("Cache-Control","no-cache");
        exchange.getResponseHeaders().set("X-Content-Type-Options","nosniff");
        exchange.getResponseHeaders().set("Referrer-Policy","strict-origin-when-cross-origin");
        exchange.getResponseHeaders().set("Content-Security-Policy","default-src 'self'; script-src 'self' https://api.mapbox.com; style-src 'self' 'unsafe-inline' https://api.mapbox.com; img-src 'self' data: blob: https://*.mapbox.com https://*.basemaps.cartocdn.com; connect-src 'self' https://*.mapbox.com https://events.mapbox.com https://*.basemaps.cartocdn.com https://fonts.openmaptiles.org; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
        if(exchange.getRequestMethod().equals("HEAD")){exchange.sendResponseHeaders(200,-1);return true;}
        exchange.sendResponseHeaders(200,Files.size(file));Files.copy(file,exchange.getResponseBody());return true;
    }
}

