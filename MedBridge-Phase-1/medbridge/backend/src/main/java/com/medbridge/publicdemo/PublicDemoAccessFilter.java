package com.medbridge.publicdemo;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Instant;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Socket-peer and global budgets: never trust request-supplied forwarding headers. */
@Component
@Profile("public-demo")
@Order(-90)
public class PublicDemoAccessFilter extends OncePerRequestFilter {
    private final PublicDemoPolicy policy;
    private final PublicDemoQuota quota;
    private final Map<String,int[]> peers=new HashMap<>();
    private long minute=-1;
    private int global,globalAuth;
    public PublicDemoAccessFilter(PublicDemoPolicy policy,PublicDemoQuota quota){this.policy=policy;this.quota=quota;}
    synchronized boolean allow(String peer,boolean auth){
        long now=Instant.now().getEpochSecond()/60;
        if(now!=minute){minute=now;global=0;globalAuth=0;peers.clear();}
        if(global>=360||(auth&&globalAuth>=30)||(!peers.containsKey(peer)&&peers.size()>=512))return false;
        int[] counts=peers.computeIfAbsent(peer,key->new int[2]);
        if(counts[0]>=180||(auth&&counts[1]>=15))return false;
        counts[0]++;global++;
        if(auth){counts[1]++;globalAuth++;}
        return true;
    }
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)throws ServletException,IOException{
        String path=request.getRequestURI(),method=request.getMethod();
        if(!path.startsWith("/api/")){chain.doFilter(request,response);return;}
        response.setHeader("Cache-Control","no-store");response.setHeader("X-Robots-Tag","noindex, nofollow");
        if(!policy.ready()){reject(response,503,"Public demo unavailable.");return;}
        if("GET".equals(method)&&("/api/public-demo/ready".equals(path)||"/api/health".equals(path))){chain.doFilter(request,response);return;}
        boolean auth=path.equals("/api/auth/login")||path.equals("/api/auth/register");
        if(!allow(request.getRemoteAddr(),auth)){response.setHeader("Retry-After","60");reject(response,429,"Public demo request limit reached.");return;}
        if("POST".equals(method)&&(path.startsWith("/api/demo/")||path.equals("/api/auth/register"))){
            String type=path.equals("/api/auth/register")?"registration":path.equals("/api/demo/photos")?"photo":"write";
            try {
                if(!quota.consume(type)){reject(response,429,"Public synthetic demo quota reached. Try again later.");return;}
            }catch(RuntimeException ex){reject(response,503,"Public demo temporarily unavailable.");return;}
        }
        chain.doFilter(request,response);
    }
    private void reject(HttpServletResponse response,int status,String message)throws IOException{
        response.setStatus(status);response.setContentType("application/json");
        response.getWriter().write("{\"error\":\""+message+"\"}");
    }
}
