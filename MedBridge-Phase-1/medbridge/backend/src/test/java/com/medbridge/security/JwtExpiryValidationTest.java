package com.medbridge.security;

import org.springframework.security.oauth2.jwt.JwtException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class JwtExpiryValidationTest {
    static String signed(String secret, String email, Instant expiry) {
        var claims = org.springframework.security.oauth2.jwt.JwtClaimsSet.builder().subject(email).issuedAt(Instant.now().minusSeconds(120));
        if (expiry != null) claims.expiresAt(expiry);
        return JwtService.encoder(secret).encode(org.springframework.security.oauth2.jwt.JwtEncoderParameters.from(
            JwtService.header(), claims.build())).getTokenValue();
    }
    @Test void rejectsAnActuallyExpiredSignedTokenAndMalformedTokens() {
        String secret = UUID.randomUUID().toString() + UUID.randomUUID();
        JwtService service = new JwtService(secret, 3600);
        String expired = signed(secret,"fictional@example.test",Instant.now().minusSeconds(60));
        assertThrows(JwtException.class, () -> service.subject(signed(secret,"fictional@example.test",null)));
        assertThrows(JwtException.class, () -> service.subject(expired));
        assertThrows(JwtException.class, () -> service.subject(UUID.randomUUID().toString()));
    }
}
