package com.medbridge.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Only an explicitly issued, still-active bearer token can authenticate.
 * The database stores SHA-256 fingerprints of high-entropy tokens, never tokens. */
@Service
public class AuthSessions {
    private final JdbcTemplate db;
    public AuthSessions(JdbcTemplate db) { this.db = db; }

    public static String fingerprint(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Session protection unavailable.", e);
        }
    }

    public void record(long userId, String token, long lifetime) {
        long now = Instant.now().getEpochSecond();
        db.update("DELETE FROM auth_sessions WHERE user_id=? AND expires_at<=?", userId, now);
        db.update("INSERT INTO auth_sessions(session_hash,user_id,expires_at) VALUES(?,?,?)",
            fingerprint(token), userId, now + lifetime);
    }

    public boolean active(long userId, String token) {
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE session_hash=? AND user_id=? AND expires_at>?)",
            Boolean.class, fingerprint(token), userId, Instant.now().getEpochSecond()));
    }

    public void revoke(String token) {
        db.update("DELETE FROM auth_sessions WHERE session_hash=?", fingerprint(token));
    }

    public void revokeAll(long userId) {
        db.update("DELETE FROM auth_sessions WHERE user_id=?", userId);
    }
}
