package hellocommunity;

/** Geographic calculations in Java, independent of maps or AI. */
public final class LocationService {
    private LocationService(){ }
    /** Great-circle distance using the mean Earth radius in kilometres. */
    public static double distanceKm(double lat1,double lon1,double lat2,double lon2){
        InputValidator.coordinates(lat1,lon1);InputValidator.coordinates(lat2,lon2);
        double a=Math.pow(Math.sin(Math.toRadians(lat2-lat1)/2),2)
            +Math.cos(Math.toRadians(lat1))*Math.cos(Math.toRadians(lat2))*Math.pow(Math.sin(Math.toRadians(lon2-lon1)/2),2);
        return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a))));
    }
}

