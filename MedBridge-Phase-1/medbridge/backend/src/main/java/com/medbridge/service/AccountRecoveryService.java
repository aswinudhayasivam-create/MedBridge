package com.medbridge.service;

import com.medbridge.config.LocalAuthSafetyConfiguration;
import com.medbridge.exception.ApiException;
import com.medbridge.model.Role;
import com.medbridge.model.User;
import com.medbridge.repository.UserRepository;
import com.medbridge.security.AuthSessions;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Self-service recovery only for individually registered, isolated fictional accounts.
 * No email delivery, privileged/shared-account reset or public account discovery. */
@Service
public class AccountRecoveryService {
    private final Environment env;
    private final UserRepository users;
    private final JdbcTemplate db;
    private final PasswordEncoder passwords;
    private final AuthSessions sessions;
    private final SecureRandom random = new SecureRandom();

    public AccountRecoveryService(Environment env, UserRepository users, JdbcTemplate db,
            PasswordEncoder passwords, AuthSessions sessions) {
        this.env = env;
        this.users = users;
        this.db = db;
        this.passwords = passwords;
        this.sessions = sessions;
    }

    private void requireLocal() {
        try { LocalAuthSafetyConfiguration.requireIsolated(env); }
        catch (RuntimeException e) { throw new ApiException(HttpStatus.NOT_FOUND, "Account recovery is unavailable."); }
    }

    private boolean eligible(User user) {
        return user.getRole() != Role.ADMIN &&
            !user.getEmail().toLowerCase(Locale.ROOT).endsWith("@medbridge.test");
    }

    private ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Recovery code is invalid or expired.");
    }

    @Transactional
    public Map<String, String> issue(String email, String password) {
        requireLocal();
        User user = users.findLockedByEmailIgnoreCase(email)
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required."));
        if (!eligible(user)) throw new ApiException(HttpStatus.FORBIDDEN, "Recovery is unavailable for shared or privileged accounts.");
        if (password.getBytes(StandardCharsets.UTF_8).length > 72 || !passwords.matches(password, user.getPasswordHash()))
            throw new ApiException(HttpStatus.FORBIDDEN, "Current password is incorrect.");
        byte[] entropy = new byte[32];
        random.nextBytes(entropy);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        Instant expires = Instant.now().plus(30, ChronoUnit.DAYS);
        db.update("DELETE FROM auth_recovery_codes WHERE user_id=?", user.getId());
        db.update("INSERT INTO auth_recovery_codes(user_id,code_hash,expires_at) VALUES(?,?,?)",
            user.getId(), AuthSessions.fingerprint(code), expires.getEpochSecond());
        return Map.of("code", code, "expiresAt", expires.toString());
    }

    @Transactional
    public void reset(String code, String newPassword) {
        requireLocal();
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ApiException(HttpStatus.BAD_REQUEST, "Password must fit in 72 UTF-8 bytes.");
        String hash = AuthSessions.fingerprint(code);
        var matches = db.queryForList("SELECT user_id FROM auth_recovery_codes WHERE code_hash=?", Long.class, hash);
        if (matches.size() != 1) throw invalid();
        long userId = matches.get(0);
        // Serialize against login, code rotation and another reset; the current locking
        // read after taking the user lock detects a code consumed by a concurrent request.
        User user = users.findLockedById(userId).orElseThrow(this::invalid);
        if (!eligible(user)) throw invalid();
        var current = db.queryForList("SELECT expires_at FROM auth_recovery_codes WHERE user_id=? AND code_hash=? FOR UPDATE",
            Long.class, userId, hash);
        if (current.size() != 1 || current.get(0) <= Instant.now().getEpochSecond()) throw invalid();
        user.setPasswordHash(passwords.encode(newPassword));
        users.saveAndFlush(user);
        db.update("DELETE FROM auth_recovery_codes WHERE user_id=?", userId);
        sessions.revokeAll(userId);
    }
}
