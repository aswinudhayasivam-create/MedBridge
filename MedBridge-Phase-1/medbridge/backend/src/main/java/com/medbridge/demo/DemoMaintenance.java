package com.medbridge.demo;

import com.medbridge.config.LocalAuthSafetyConfiguration;
import com.medbridge.review.ReviewModePolicy;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.slf4j.LoggerFactory;

/** Bounded housekeeping only within a verified fictional database. */
@Component
public class DemoMaintenance {
    private com.medbridge.publicdemo.PublicDemoPolicy publicDemo;
    @org.springframework.beans.factory.annotation.Autowired(required=false)
    public void setPublicDemo(com.medbridge.publicdemo.PublicDemoPolicy policy){this.publicDemo=policy;}
    private final DemoService service;
    private final JdbcTemplate db;
    private final Environment environment;
    private final ReviewModePolicy review;

    public DemoMaintenance(DemoService service, JdbcTemplate db, Environment environment, ReviewModePolicy review) {
        this.service = service;
        this.db = db;
        this.environment = environment;
        this.review = review;
    }

    @Scheduled(initialDelay = 60000, fixedDelay = 60000)
    public void sweep() {
        if (publicDemo!=null&&publicDemo.requested()) {
            if(!publicDemo.ready())return;
        } else if (review.requested()) {
            if (!review.ready()) return;
        } else {
            if (!environment.getProperty("app.demo-workflows", Boolean.class, false)) return;
            LocalAuthSafetyConfiguration.requireIsolated(environment);
        }
        // Candidate filtering is bounded; each write revalidates under the transactional row lock.
        var approved = db.queryForList("SELECT r.request_id FROM requests r JOIN demo_request_details d ON d.request_id=r.request_id"
            + " JOIN medicines m ON m.medicine_id=r.medicine_id JOIN users u ON u.user_id=r.receiver_id"
            + " WHERE r.status='APPROVED' AND (u.verified=false OR m.expiry_date<?"
            + " OR (d.code_expires IS NULL AND r.approved_at<=DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 7 DAY))"
            + " OR d.code_expires<=?) ORDER BY r.request_id LIMIT 100",
            java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")),
            java.time.LocalDateTime.now(java.time.ZoneId.of("Asia/Kolkata")).minusHours(24));
        for (var row : approved) {
            try { service.releaseLapsedRequest(DemoSafety.id(row,"request_id")); }
            catch (RuntimeException ex) { LoggerFactory.getLogger(getClass()).warn("Reservation housekeeping deferred; will retry."); }
        }
        var photos = db.queryForList("SELECT p.photo_id FROM demo_photos p WHERE p.created_at<DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 DAY)"
            + " AND NOT EXISTS (SELECT 1 FROM demo_medicine_details d WHERE d.photo_id=p.photo_id)"
            + " ORDER BY p.photo_id LIMIT 100");
        for (var row : photos) {
            try { service.prunePhoto(DemoSafety.id(row,"photo_id")); }
            catch (RuntimeException ex) { LoggerFactory.getLogger(getClass()).warn("Upload housekeeping deferred; will retry."); }
        }
    }
}
