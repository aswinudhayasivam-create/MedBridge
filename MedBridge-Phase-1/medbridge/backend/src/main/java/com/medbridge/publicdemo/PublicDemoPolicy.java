package com.medbridge.publicdemo;

import java.net.URI;
import java.util.*;
import org.springframework.core.env.Environment;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.stereotype.Component;

@Component
public class PublicDemoPolicy {
    public static final String DATABASE="medbridgepublicdemo";
    public static final String MARKER="medbridge-public-demo-v1";
    public static final String PURPOSE="SYNTHETIC_PUBLIC_DEMO_ONLY";
    private static final Set<String> FIXTURES=Set.of("meera@medbridge.test","divya@medbridge.test","pending@medbridge.test","admin@medbridge.test");
    private final Environment env;
    private volatile boolean verified;
    public PublicDemoPolicy(Environment env){this.env=env;}
    String p(String name){return env.getProperty(name,"");}
    public boolean requested(){return env.getProperty("app.public-demo.enabled",Boolean.class,false)||Arrays.asList(env.getActiveProfiles()).contains("public-demo");}
    public boolean ready(){try{requireConfiguration();return verified;}catch(RuntimeException e){return false;}}
    void markVerified(){requireConfiguration();verified=true;}
    public static boolean fictionalEmail(String email){return email!=null&&email.trim().toLowerCase(Locale.ROOT).matches("[a-z0-9][a-z0-9._+-]{0,80}@demo\\.medbridge\\.invalid");}
    public static boolean allowedIdentity(String email){return fictionalEmail(email)||email!=null&&FIXTURES.contains(email.trim().toLowerCase(Locale.ROOT));}
    public void requireConfiguration(){
        try {
            require(Arrays.equals(env.getActiveProfiles(),new String[]{"public-demo"})&&env.getProperty("app.public-demo.enabled",Boolean.class,false));
            require(!env.getProperty("app.allow-registration",Boolean.class,false)&&!env.getProperty("app.demo-workflows",Boolean.class,false)&&!env.getProperty("app.review.enabled",Boolean.class,false));
            require("0.0.0.0".equals(p("server.address"))&&"none".equals(p("spring.jpa.hibernate.ddl-auto"))&&"never".equals(p("spring.sql.init.mode")));
            require("com.mysql.cj.jdbc.Driver".equals(p("spring.datasource.driver-class-name")));
            for(String key: List.of("spring.datasource.hikari.jdbc-url","spring.datasource.jndi-name","spring.datasource.hikari.data-source-class-name"))require(p(key).isBlank());
            require(Binder.get(env).bind("spring.datasource.hikari.data-source-properties",Bindable.mapOf(String.class,String.class)).orElse(Map.of()).isEmpty());
            String host=p("app.public-demo.database-host");
            require(host.matches("[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.tidbcloud\\.com"));
            require(p("spring.datasource.url").equals("jdbc:mysql://"+host+":4000/"+DATABASE+"?sslMode=VERIFY_IDENTITY&serverTimezone=UTC"));
            require(p("spring.datasource.username").matches("[A-Za-z0-9]{1,32}\\.mb_public_demo"));
            require("system".equals(p("app.public-demo.tls-trust")));
            require("SET SESSION foreign_key_checks=ON, tidb_txn_mode='pessimistic'".equals(p("spring.datasource.hikari.connection-init-sql")));
            URI origin=URI.create(p("app.frontend-url"));
            require("https".equals(origin.getScheme())&&origin.getHost()!=null&&origin.getUserInfo()==null&&origin.getPath().isEmpty()&&origin.getRawQuery()==null&&origin.getFragment()==null&&origin.getPort()==-1);
            require(!origin.getHost().equalsIgnoreCase("localhost")&&!origin.getHost().matches("[0-9.]+"));
            String secret=p("app.jwt.secret"),password=p("spring.datasource.password");
            require(secret.length()>=48&&secret.length()<=128&&secret.chars().distinct().count()>=12);
            require(password.length()>=24&&password.length()<=128&&password.chars().distinct().count()>=12&&!password.equals(secret));
            require("none".equals(p("server.forward-headers-strategy")));
        }catch(RuntimeException e){throw new IllegalStateException("Public demo environment is unavailable or incorrectly isolated.");}
    }
    private static void require(boolean valid){if(!valid)throw new IllegalStateException();}
}
