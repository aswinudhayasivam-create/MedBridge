package com.medbridge.publicdemo;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
@RestController
@Profile("public-demo")
public class PublicDemoController {
    private final PublicDemoPolicy policy;
    private final org.springframework.jdbc.core.JdbcTemplate db;
    public PublicDemoController(PublicDemoPolicy policy,org.springframework.jdbc.core.JdbcTemplate db){this.policy=policy;this.db=db;}
    @GetMapping("/api/auth/public-demo-mode")
    public ResponseEntity<Map<String,Object>> capability(){
        if(!policy.ready())return ResponseEntity.status(503).body(Map.of("error","Public demo unavailable."));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(Map.of("environment","isolated-public-demo","demoEnabled",true,"registrationEnabled",true,"syntheticOnly",true));
    }
    @GetMapping("/api/public-demo/ready")
    public ResponseEntity<Map<String,Object>> ready(){
        boolean active=false;
        try{active=policy.ready()&&db.queryForObject("SELECT 1",Integer.class)==1;}catch(RuntimeException ignored){}
        return ResponseEntity.status(active?200:503).body(Map.of("ready",active,"syntheticOnly",true));
    }
}
