package com.medbridge.publicdemo;
import java.time.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Durable attempt budgets: never reset at restart. Failed requests count deliberately. */
@Service
@Profile("public-demo")
public class PublicDemoQuota {
    private final JdbcTemplate db;
    public PublicDemoQuota(JdbcTemplate db){this.db=db;}
    @Transactional
    public boolean consume(String type){
        int lifetime=switch(type){case "registration"->250;case "photo"->200;default->10000;};
        int daily=switch(type){case "registration"->25;case "photo"->30;default->250;};
        // Serialize all budget updates in a consistent lock order; at most two rows per day.
        db.queryForList("SELECT environment_id FROM public_demo_environment WHERE environment_id=? FOR UPDATE",PublicDemoPolicy.MARKER);
        String day=LocalDate.now(ZoneOffset.UTC).toString();
        String total=type+":lifetime",today=type+":"+day;
        db.update("INSERT IGNORE INTO public_demo_quota(bucket,used) VALUES(?,0),(?,0)",total,today);
        int used=db.queryForObject("SELECT used FROM public_demo_quota WHERE bucket=?",Integer.class,total);
        int usedToday=db.queryForObject("SELECT used FROM public_demo_quota WHERE bucket=?",Integer.class,today);
        if(used>=lifetime||usedToday>=daily)return false;
        db.update("UPDATE public_demo_quota SET used=used+1 WHERE bucket IN (?,?)",total,today);
        // Bound the historical quota metadata itself. UTC ISO dates sort lexically.
        db.update("DELETE FROM public_demo_quota WHERE bucket LIKE ? AND bucket<?",type+":____-__-__",type+":"+LocalDate.now(ZoneOffset.UTC).minusDays(7));
        return true;
    }
}
