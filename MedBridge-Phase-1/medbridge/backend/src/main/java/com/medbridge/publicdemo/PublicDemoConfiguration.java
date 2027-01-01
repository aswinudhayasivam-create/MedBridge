package com.medbridge.publicdemo;

import com.medbridge.demo.DemoConfiguration;
import java.util.*;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods=false)
public class PublicDemoConfiguration {
    @Bean static BeanFactoryPostProcessor publicDemoGuard(Environment env){
        return factory->{var policy=new PublicDemoPolicy(env);if(policy.requested())policy.requireConfiguration();};
    }
    @Bean ApplicationRunner publicDemoProvision(PublicDemoPolicy policy,JdbcTemplate db,PasswordEncoder passwords,PlatformTransactionManager transactions){
        return args->{
            if(!policy.requested())return;
            policy.requireConfiguration();
            verify(db);
            new TransactionTemplate(transactions).executeWithoutResult(status->{
                db.queryForList("SELECT environment_id FROM public_demo_environment WHERE environment_id=? FOR UPDATE",PublicDemoPolicy.MARKER);
                DemoConfiguration.provision(db,passwords,"Meera K","meera@medbridge.test","DemoDonor2026!","DONOR",false,null,null);
                DemoConfiguration.provision(db,passwords,"Divya Rao","divya@medbridge.test","DemoNgo2026!","NGO",true,"Verified test NGO","DEMO-GREEN-2026");
                DemoConfiguration.provision(db,passwords,"Test contact","pending@medbridge.test","DemoPending2026!","NGO",false,"Pending test NGO","DEMO-HOPE-2026");
                DemoConfiguration.provision(db,passwords,"MedBridge Review Team","admin@medbridge.test","DemoAdmin2026!","ADMIN",false,null,null);
            });
            policy.markVerified();
        };
    }
    static void verify(JdbcTemplate db){
        if(!PublicDemoPolicy.DATABASE.equals(db.queryForObject("SELECT DATABASE()",String.class)))fail();
        var rows=db.queryForList("SELECT environment_id,purpose,schema_version FROM public_demo_environment");
        if(rows.size()!=1||!PublicDemoPolicy.MARKER.equals(rows.get(0).get("environment_id"))||!PublicDemoPolicy.PURPOSE.equals(rows.get(0).get("purpose"))||((Number)rows.get(0).get("schema_version")).intValue()!=1)fail();
        if(!db.queryForObject("SELECT VERSION()",String.class).toLowerCase(Locale.ROOT).contains("tidb"))fail();
        if(db.queryForObject("SELECT @@foreign_key_checks",Integer.class)!=1||db.queryForObject("SELECT @@GLOBAL.tidb_enable_check_constraint",Integer.class)!=1||db.queryForObject("SELECT @@GLOBAL.tidb_enable_foreign_key",Integer.class)!=1||!"pessimistic".equalsIgnoreCase(db.queryForObject("SELECT @@tidb_txn_mode",String.class)))fail();
        requireRestrictedGrants(db.query("SHOW GRANTS",(rs,row)->rs.getString(1)));
        for(var user:db.queryForList("SELECT email,role FROM users")){
            String email=(String)user.get("email");
            if(!PublicDemoPolicy.allowedIdentity(email)||("ADMIN".equals(user.get("role"))&&!"admin@medbridge.test".equals(email)))fail();
            Map<String,String> fixtureRoles=Map.of("meera@medbridge.test","DONOR","divya@medbridge.test","NGO","pending@medbridge.test","NGO","admin@medbridge.test","ADMIN");
            if(fixtureRoles.containsKey(email)&&!fixtureRoles.get(email).equals(user.get("role")))fail();
        }
        for(String table:List.of("users","ngo_profiles","medicines","requests","notifications","demo_medicine_details","demo_photos","demo_request_details","demo_events","demo_ngo_applications","auth_sessions","auth_recovery_codes","public_demo_environment","public_demo_quota"))
            if(db.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?",Integer.class,table)!=1)fail();
        if(db.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()",Integer.class)!=14)fail();
        if(db.queryForObject("SELECT COUNT(*) FROM auth_recovery_codes",Long.class)!=0)fail();
    }
    static void requireRestrictedGrants(List<String> grants){
        Set<String> expected=Set.of("SELECT","INSERT","UPDATE","DELETE"),effective=new HashSet<>();
        for(String grant:grants){
            var match=java.util.regex.Pattern.compile("^GRANT ([A-Z, ]+) ON (\\*|`?"+PublicDemoPolicy.DATABASE+"`?)\\.\\* TO (?:'[A-Za-z0-9_.]+'|`[A-Za-z0-9_.]+`)@(?:'[^']+'|`[^`]+`)$",java.util.regex.Pattern.CASE_INSENSITIVE).matcher(grant);
            if(!match.matches())fail();
            var privileges=new HashSet<>(Arrays.asList(match.group(1).toUpperCase(Locale.ROOT).split("\\s*,\\s*")));
            String scope=match.group(2).replace("`","");
            if(scope.equals("*")&&privileges.equals(Set.of("USAGE")))continue;
            if(!scope.equalsIgnoreCase(PublicDemoPolicy.DATABASE)||privileges.isEmpty()||!expected.containsAll(privileges))fail();
            effective.addAll(privileges);
        }
        if(!effective.equals(expected))fail();
    }
    private static void fail(){throw new IllegalStateException("Public demo database isolation proof failed.");}
}
