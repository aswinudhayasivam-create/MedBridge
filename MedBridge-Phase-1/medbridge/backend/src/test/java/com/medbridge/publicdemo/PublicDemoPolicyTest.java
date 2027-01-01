package com.medbridge.publicdemo;

import com.medbridge.config.DemoIdentityPolicy;
import com.medbridge.config.RegistrationPolicy;
import com.medbridge.exception.ApiException;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class PublicDemoPolicyTest {
    static MockEnvironment isolated(){
        MockEnvironment env=new MockEnvironment();
        env.setActiveProfiles("public-demo");
        return env.withProperty("app.public-demo.enabled","true")
            .withProperty("server.address","0.0.0.0")
            .withProperty("server.forward-headers-strategy","none")
            .withProperty("spring.jpa.hibernate.ddl-auto","none")
            .withProperty("spring.sql.init.mode","never")
            .withProperty("spring.datasource.driver-class-name","com.mysql.cj.jdbc.Driver")
            .withProperty("app.public-demo.database-host","fictional.test.tidbcloud.com")
            .withProperty("spring.datasource.url","jdbc:mysql://fictional.test.tidbcloud.com:4000/medbridgepublicdemo?sslMode=VERIFY_IDENTITY&serverTimezone=UTC")
            .withProperty("spring.datasource.username","fictional.mb_public_demo")
            .withProperty("spring.datasource.password",UUID.randomUUID().toString())
            .withProperty("app.jwt.secret",UUID.randomUUID().toString()+UUID.randomUUID())
            .withProperty("app.public-demo.tls-trust","system")
            .withProperty("spring.datasource.hikari.connection-init-sql","SET SESSION foreign_key_checks=ON, tidb_txn_mode='pessimistic'")
            .withProperty("app.frontend-url","https://public-demo.example.invalid");
    }
    @Test void configurationAndDatabaseVerificationAreBothRequired(){
        var env=isolated();var policy=new PublicDemoPolicy(env);
        assertDoesNotThrow(policy::requireConfiguration);assertFalse(policy.ready());
        policy.markVerified();assertTrue(policy.ready());
        env.setProperty("app.public-demo.enabled","false");assertFalse(policy.ready());
    }
    @Test void unsafeConfigNeverEnablesPublicMode(){
        var invalid=Map.of("app.public-demo.enabled","false","spring.datasource.url","jdbc:mysql://fictional.test.tidbcloud.com:4000/medbridgeportfolio?sslMode=VERIFY_IDENTITY&serverTimezone=UTC",
            "spring.datasource.username","fictional.root","app.frontend-url","https://one.invalid,https://two.invalid","app.public-demo.tls-trust","custom",
            "spring.sql.init.mode","always","app.allow-registration","true","app.demo-workflows","true","server.forward-headers-strategy","native");
        invalid.forEach((k,v)->assertThrows(IllegalStateException.class,()->new PublicDemoPolicy(isolated().withProperty(k,v)).requireConfiguration(),k));
        var mixed=isolated();mixed.setActiveProfiles("public-demo","local-auth");
        assertThrows(IllegalStateException.class,()->new PublicDemoPolicy(mixed).requireConfiguration());
    }
    @Test void publicIdentityAndRegistrationBoundaries(){
        var env=isolated();var p=new PublicDemoPolicy(env);var registration=new RegistrationPolicy(env);registration.setPublicDemo(p);
        var identity=new DemoIdentityPolicy(env);identity.setPublicDemo(p);
        assertFalse(identity.allows("admin@medbridge.test"));assertThrows(ApiException.class,registration::requireRegistration);
        p.markVerified();assertDoesNotThrow(registration::requireRegistration);
        assertTrue(identity.allows("admin@medbridge.test"));
        assertTrue(identity.allows("generated-1@demo.medbridge.invalid"));
        assertFalse(identity.allows("person@example.invalid"));
        assertFalse(identity.allows("other@medbridge.test"));
        assertFalse(identity.allows("donor@review.medbridge.invalid"));
        assertThrows(ApiException.class,()->registration.requireRegistrationEmail("admin@medbridge.test"));
        assertThrows(ApiException.class,()->registration.requireRegistrationEmail("person@example.invalid"));
        assertDoesNotThrow(()->registration.requireRegistrationEmail("generated-1@demo.medbridge.invalid"));
    }
    @Test void grantsMustExclusivelyTargetDedicatedDatabase(){
        assertDoesNotThrow(()->PublicDemoConfiguration.requireRestrictedGrants(List.of("GRANT USAGE ON *.* TO 'fictional.mb_public_demo'@'%'","GRANT SELECT, INSERT, UPDATE, DELETE ON `medbridgepublicdemo`.* TO 'fictional.mb_public_demo'@'%'")));
        for(String invalid:List.of("GRANT ALL PRIVILEGES ON *.* TO 'fictional.mb_public_demo'@'%'","GRANT SELECT, INSERT, UPDATE, DELETE ON `medbridgeportfolio`.* TO 'fictional.mb_public_demo'@'%'","GRANT SELECT, INSERT, UPDATE, DELETE ON `medbridgepublicdemo`.* TO 'fictional.mb_public_demo'@'%' WITH GRANT OPTION"))
            assertThrows(IllegalStateException.class,()->PublicDemoConfiguration.requireRestrictedGrants(List.of(invalid)));
    }
}
