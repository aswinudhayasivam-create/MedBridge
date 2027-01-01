package com.medbridge.security;

import com.medbridge.model.User;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final long expirySeconds;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expiry-seconds:3600}") long expirySeconds) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32
                || secret.isBlank() || secret.startsWith("replace_with_"))
            throw new IllegalStateException("JWT_SECRET requires at least 32 random bytes");
        if (expirySeconds <= 0 || expirySeconds > 86400)
            throw new IllegalStateException("JWT expiry must be between 1 and 86400 seconds");
        this.expirySeconds = expirySeconds;
        encoder = encoder(secret);
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }

    static JwtEncoder encoder(String secret) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(secret.getBytes(StandardCharsets.UTF_8)));
    }

    static JwsHeader header() {
        return JwsHeader.with(MacAlgorithm.HS256).build();
    }

    public String generate(User user) {
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().subject(user.getEmail()).id(java.util.UUID.randomUUID().toString()).issuedAt(now)
            .expiresAt(now.plusSeconds(expirySeconds)).build();
        return encoder.encode(JwtEncoderParameters.from(header(), claims)).getTokenValue();
    }

    public String subject(String token) {
        Jwt jwt = decoder.decode(token);
        Instant now = Instant.now();
        if (jwt.getSubject() == null || jwt.getSubject().isBlank() || jwt.getIssuedAt() == null
                || jwt.getIssuedAt().isAfter(now) || jwt.getExpiresAt() == null
                || !jwt.getExpiresAt().isAfter(now)
                || jwt.getExpiresAt().isAfter(jwt.getIssuedAt().plusSeconds(expirySeconds)))
            throw new BadJwtException("Invalid session");
        return jwt.getSubject();
    }

    public long expirySeconds() { return expirySeconds; }
}
