package com.medbridge.controller;

import com.medbridge.dto.*;
import com.medbridge.service.AuthService;
import com.medbridge.service.AccountRecoveryService;
import com.medbridge.security.AuthSessions;
import jakarta.validation.constraints.*;
import java.util.Map;
import com.medbridge.config.RegistrationPolicy;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final RegistrationPolicy registration;
    private final AuthSessions sessions;
    private final AccountRecoveryService recovery;
    public AuthController(AuthService auth, RegistrationPolicy registration, AuthSessions sessions, AccountRecoveryService recovery) { this.auth=auth; this.registration=registration; this.sessions=sessions; this.recovery=recovery; }
    @PostMapping("/register") public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest body) {
        // Reject before the transactional service is invoked or any repository is touched.
        registration.requireRegistration();
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(body));
    }
    @PostMapping("/login") public AuthResponse login(@Valid @RequestBody LoginRequest body) { return auth.login(body); }
    @PostMapping("/logout") public Map<String, Boolean> logout(@RequestHeader("Authorization") String bearer) {
        sessions.revoke(bearer.substring(7));
        return Map.of("revoked", true);
    }
    public record RecoveryIssue(@NotBlank @Size(max=72) String password) {}
    public record RecoveryReset(@NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String code,
        @NotBlank @Size(min=12,max=72) String password) {}
    @PostMapping("/recovery-code") public ResponseEntity<Map<String, String>> recoveryCode(Authentication auth,
            @Valid @RequestBody RecoveryIssue input) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(recovery.issue(auth.getName(), input.password()));
    }
    @PostMapping("/recover") public Map<String, Boolean> recover(@Valid @RequestBody RecoveryReset input) {
        recovery.reset(input.code(), input.password());
        return Map.of("reset", true);
    }
    @GetMapping("/me") public UserResponse me(Authentication authentication) { return auth.me(authentication.getName()); }
}
