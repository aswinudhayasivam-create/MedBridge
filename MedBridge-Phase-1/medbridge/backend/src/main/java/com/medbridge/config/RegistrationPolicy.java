package com.medbridge.config;

import com.medbridge.exception.ApiException;
import com.medbridge.publicdemo.PublicDemoPolicy;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class RegistrationPolicy {
    private PublicDemoPolicy publicDemo;
    @org.springframework.beans.factory.annotation.Autowired(required=false)
    public void setPublicDemo(PublicDemoPolicy policy){this.publicDemo=policy;}
    private boolean publicRequested(){return publicDemo!=null&&publicDemo.requested();}
    private final Environment environment;

    public RegistrationPolicy(Environment environment) { this.environment = environment; }

    public boolean isPublicRegistration(){return publicRequested();}
    public void requireRegistrationEmail(String email){
        if(publicRequested()&&!PublicDemoPolicy.fictionalEmail(email))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Use a fictional @demo.medbridge.invalid email.");
    }
    public void requireRegistration() {
        if(publicRequested()){
            if(!publicDemo.ready())throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Public demo unavailable.");
            return;
        }
        if (!environment.getProperty("app.allow-registration", Boolean.class, false)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Registration is unavailable in this environment.");
        }
        LocalAuthSafetyConfiguration.requireIsolated(environment);
    }
}
