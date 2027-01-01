package com.medbridge.service;

import com.medbridge.dto.*;
import com.medbridge.model.*;
import com.medbridge.repository.*;
import com.medbridge.security.JwtService;
import com.medbridge.security.AuthSessions;
import com.medbridge.exception.ApiException;
import com.medbridge.config.RegistrationPolicy;
import com.medbridge.config.DemoIdentityPolicy;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Locale;

@Service
public class AuthService {
    private final UserRepository users;
    private final NgoProfileRepository ngos;
    private final PasswordEncoder passwords;
    private final JwtService jwt;
    private final AuthSessions sessions;
    private final RegistrationPolicy registration;
    private final DemoIdentityPolicy demoIdentities;
    public AuthService(UserRepository users, NgoProfileRepository ngos, PasswordEncoder passwords, JwtService jwt, RegistrationPolicy registration, DemoIdentityPolicy demoIdentities, AuthSessions sessions) {
        this.users=users; this.ngos=ngos; this.passwords=passwords; this.jwt=jwt;
        this.registration=registration; this.demoIdentities=demoIdentities; this.sessions=sessions;
    }
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        registration.requireRegistration();
        registration.requireRegistrationEmail(request.email());
        if(registration.isPublicRegistration() && (request.latitude()!=null || request.longitude()!=null)) throw new ApiException(HttpStatus.BAD_REQUEST,"Do not submit real locations; public demo uses a fictional test area.");
        demoIdentities.requireAllowed(request.email());
        if (request.role()==Role.ADMIN) throw new ApiException(HttpStatus.BAD_REQUEST,"Admin registration is disabled");
        if (request.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Password must fit in 72 UTF-8 bytes.");
        if ((request.latitude()==null)!=(request.longitude()==null))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Provide both test coordinates or leave both empty.");
        String email=request.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmailIgnoreCase(email)) throw new ApiException(HttpStatus.CONFLICT,"Email already registered");
        if (request.role()==Role.NGO) {
            if (blank(request.orgName())||blank(request.licenseNo())||blank(request.serviceArea()))
                throw new ApiException(HttpStatus.BAD_REQUEST,"NGO organization name, license and service area are required");
            if (request.orgName().length()>200 || request.licenseNo().length()>100 || request.serviceArea().length()>200)
                throw new ApiException(HttpStatus.BAD_REQUEST,"NGO details exceed allowed length");
            if (ngos.existsByLicenseNoIgnoreCase(request.licenseNo().trim()))
                throw new ApiException(HttpStatus.CONFLICT,"NGO license already registered");
        }
        User user=new User();
        user.setName(request.name().trim()); user.setEmail(email);
        user.setPasswordHash(passwords.encode(request.password()));
        user.setRole(request.role()); user.setVerified(false);
        // Registration is restricted to loopback. Match fixtures without asking for real locations.
        user.setLatitude(request.latitude()==null ? new java.math.BigDecimal("13.0000") : request.latitude());
        user.setLongitude(request.longitude()==null ? new java.math.BigDecimal("80.2500") : request.longitude());
        if (request.role()==Role.NGO) {
            NgoProfile profile=new NgoProfile();
            profile.setOrgName(request.orgName().trim()); profile.setLicenseNo(request.licenseNo().trim());
            profile.setServiceArea(request.serviceArea().trim()); user.setNgoProfile(profile);
        }
        User saved=users.saveAndFlush(user);
        return issue(saved);
    }
    @Transactional
    public AuthResponse login(LoginRequest request) {
        demoIdentities.requireAllowed(request.email());
        User user=users.findLockedByEmailIgnoreCase(request.email().trim())
            .orElseThrow(()->new ApiException(HttpStatus.UNAUTHORIZED,"Invalid email or password"));
        demoIdentities.requireAllowed(user.getEmail());
        if (request.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72 || !passwords.matches(request.password(),user.getPasswordHash()))
            throw new ApiException(HttpStatus.UNAUTHORIZED,"Invalid email or password");
        return issue(user);
    }
    private AuthResponse issue(User user) {
        String token = jwt.generate(user);
        sessions.record(user.getId(), token, jwt.expirySeconds());
        return new AuthResponse(token, "Bearer", jwt.expirySeconds(), UserResponse.from(user));
    }
    @Transactional(readOnly=true)
    public UserResponse me(String email) {
        demoIdentities.requireAllowed(email);
        return users.findByEmailIgnoreCase(email)
            .filter(user -> demoIdentities.allows(user.getEmail())).map(UserResponse::from)
            .orElseThrow(()->new ApiException(HttpStatus.UNAUTHORIZED,"Authentication required"));
    }
    private boolean blank(String value) { return value==null || value.isBlank(); }
}
