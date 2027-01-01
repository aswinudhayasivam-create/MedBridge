package com.medbridge.security;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import static org.junit.jupiter.api.Assertions.*;

/** Opt-in real MySQL test. No substitute database and no committed account credentials. */
@org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("local-auth")
class LocalAuthMySqlIT {
    @Autowired TestRestTemplate http;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate database;
    @Autowired PasswordEncoder passwords;
    @Autowired ConfigurableEnvironment environment;
    @LocalServerPort int port;

    @Test void isolatedAccountsAndAuthorization() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String donorEmail = "donor-" + suffix + "@example.invalid";
        String ngoEmail = "ngo-" + suffix + "@example.invalid";
        String password = UUID.randomUUID().toString();
        String license = UUID.randomUUID().toString();
        Map<String, Object> donor = new HashMap<>(Map.of("name", "Fictional Donor", "email", donorEmail,
            "password", password, "role", "DONOR"));
        Map<String, Object> ngo = new HashMap<>(Map.of("name", "Fictional NGO Contact", "email", ngoEmail,
            "password", password, "role", "NGO", "orgName", "Fictional Organization", "licenseNo", license,
            "serviceArea", "Fictional Test Area"));
        ngo.put("verified", true); // Public requests cannot approve their own NGO.
        try {
            assertEquals("isolated-local-auth", body(call(HttpMethod.GET, "/api/auth/local-mode", null, null)).path("environment").asText());
            ResponseEntity<String> registered = call(HttpMethod.POST, "/api/auth/register", donor, null);
            assertEquals(201, registered.getStatusCode().value());
            JsonNode donorResponse = body(registered);
            assertNoPassword(donorResponse);
            assertEquals(13.0, donorResponse.path("user").path("latitude").asDouble());
            assertEquals(80.25, donorResponse.path("user").path("longitude").asDouble());
            assertEquals(400, call(HttpMethod.POST,"/api/auth/register",Map.of("role","DONOR","name","Test","email","bytes@example.invalid","password","é".repeat(40)),null).getStatusCode().value());
            String donorToken = donorResponse.path("token").asText();
            assertFalse(donorToken.isBlank());
            String stored = database.queryForObject("SELECT password_hash FROM users WHERE email = ?", String.class, donorEmail);
            assertNotEquals(password, stored);
            assertTrue(passwords.matches(password, stored));
            assertEquals("DONOR", body(call(HttpMethod.GET, "/api/auth/me", null, donorToken)).path("role").asText());
            assertEquals(200, call(HttpMethod.GET, "/api/roles/donor", null, donorToken).getStatusCode().value());
            for (String role : new String[]{"ngo", "admin"}) {
                assertEquals(403, call(HttpMethod.GET, "/api/roles/" + role, null, donorToken).getStatusCode().value());
            }
            ResponseEntity<String> login = call(HttpMethod.POST, "/api/auth/login", Map.of("email", donorEmail, "password", password), null);
            assertEquals(200, login.getStatusCode().value());
            assertNoPassword(body(login));
            assertEquals(donorEmail, body(call(HttpMethod.GET, "/api/auth/me", null, body(login).path("token").asText())).path("email").asText());

            // Another login produces a distinct active bearer, and sign-out revokes only
            // the token that was explicitly used. Copied signed JWTs cannot be replayed.
            String secondToken = body(login).path("token").asText();
            assertNotEquals(donorToken, secondToken);
            assertEquals(200, call(HttpMethod.POST, "/api/auth/logout", null, secondToken).getStatusCode().value());
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, secondToken).getStatusCode().value());
            assertEquals(200, call(HttpMethod.GET, "/api/auth/me", null, donorToken).getStatusCode().value());
            String activeToken = body(call(HttpMethod.POST, "/api/auth/login", Map.of("email", donorEmail, "password", password), null)).path("token").asText();
            assertEquals(200, call(HttpMethod.GET, "/api/auth/me", null, activeToken).getStatusCode().value());
            var unrecordedUser = new com.medbridge.model.User();
            unrecordedUser.setEmail(donorEmail);
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null,
                new JwtService(environment.getRequiredProperty("app.jwt.secret"), 3600).generate(unrecordedUser)).getStatusCode().value());
            assertNotEquals(activeToken, database.queryForObject("SELECT session_hash FROM auth_sessions WHERE session_hash=?", String.class, AuthSessions.fingerprint(activeToken)));
            assertEquals(403, call(HttpMethod.POST, "/api/auth/recovery-code", Map.of("password", UUID.randomUUID().toString()), donorToken).getStatusCode().value());
            String expiredCode = body(call(HttpMethod.POST, "/api/auth/recovery-code", Map.of("password", password), donorToken)).path("code").asText();
            database.update("UPDATE auth_recovery_codes SET expires_at=0 WHERE code_hash=?", AuthSessions.fingerprint(expiredCode));
            assertEquals(401, call(HttpMethod.POST, "/api/auth/recover", Map.of("code", expiredCode, "password", UUID.randomUUID().toString()), null).getStatusCode().value());
            String oldCode = body(call(HttpMethod.POST, "/api/auth/recovery-code", Map.of("password", password), donorToken)).path("code").asText();
            String code = body(call(HttpMethod.POST, "/api/auth/recovery-code", Map.of("password", password), donorToken)).path("code").asText();
            assertTrue(code.matches("[A-Za-z0-9_-]{43}"));
            assertNotEquals(oldCode, code);
            assertNotEquals(code, database.queryForObject("SELECT c.code_hash FROM auth_recovery_codes c JOIN users u ON u.user_id=c.user_id WHERE u.email=?", String.class, donorEmail));
            String newPassword = UUID.randomUUID().toString();
            assertEquals(401, call(HttpMethod.POST, "/api/auth/recover", Map.of("code", oldCode, "password", newPassword), null).getStatusCode().value());
            assertEquals(200, call(HttpMethod.POST, "/api/auth/recover", Map.of("code", code, "password", newPassword), null).getStatusCode().value());
            assertEquals(401, call(HttpMethod.POST, "/api/auth/recover", Map.of("code", code, "password", UUID.randomUUID().toString()), null).getStatusCode().value());
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, donorToken).getStatusCode().value());
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, activeToken).getStatusCode().value());
            assertEquals(401, call(HttpMethod.POST, "/api/auth/login", Map.of("email", donorEmail, "password", password), null).getStatusCode().value());
            assertEquals(200, call(HttpMethod.POST, "/api/auth/login", Map.of("email", donorEmail, "password", newPassword), null).getStatusCode().value());

            ResponseEntity<String> ngoRegistered = call(HttpMethod.POST, "/api/auth/register", ngo, null);
            assertEquals(201, ngoRegistered.getStatusCode().value());
            JsonNode ngoResponse = body(ngoRegistered);
            assertNoPassword(ngoResponse);
            assertFalse(ngoResponse.path("user").path("verified").asBoolean(true));
            assertEquals(Boolean.FALSE, database.queryForObject("SELECT verified FROM users WHERE email = ?", Boolean.class, ngoEmail));
            assertEquals(license, database.queryForObject("SELECT n.license_no FROM ngo_profiles n JOIN users u ON u.user_id=n.ngo_id WHERE u.email=?", String.class, ngoEmail));
            String ngoToken = ngoResponse.path("token").asText();
            ResponseEntity<String> ngoLogin = call(HttpMethod.POST, "/api/auth/login", Map.of("email", ngoEmail, "password", password), null);
            assertEquals(200, ngoLogin.getStatusCode().value());
            assertNoPassword(body(ngoLogin));
            JsonNode ngoProfile = body(call(HttpMethod.GET, "/api/auth/me", null, ngoToken));
            assertFalse(ngoProfile.path("verified").asBoolean(true));
            assertNoPassword(ngoProfile);
            for (String role : new String[]{"ngo", "donor", "admin"}) {
                assertEquals(403, call(HttpMethod.GET, "/api/roles/" + role, null, ngoToken).getStatusCode().value());
            }
            assertEquals(409, call(HttpMethod.POST, "/api/auth/register", donor, null).getStatusCode().value());
            ngo.put("email", "duplicate-" + suffix + "@example.invalid");
            assertEquals(409, call(HttpMethod.POST, "/api/auth/register", ngo, null).getStatusCode().value());
            donor.put("role", "ADMIN");
            assertEquals(400, call(HttpMethod.POST, "/api/auth/register", donor, null).getStatusCode().value());
            donor.put("role", "DONOR");
            donor.put("email", "invalid-" + suffix + "@example.invalid");
            donor.put("name", "");
            ResponseEntity<String> validation = call(HttpMethod.POST, "/api/auth/register", donor, null);
            assertEquals(400, validation.getStatusCode().value());
            assertTrue(body(validation).path("fields").has("name"));
            donor.put("name", "Fictional Donor");
            assertEquals(401, call(HttpMethod.POST, "/api/auth/login", Map.of("email", donorEmail, "password", UUID.randomUUID().toString()), null).getStatusCode().value());
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, null).getStatusCode().value());
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, UUID.randomUUID().toString()).getStatusCode().value());
            String expired = JwtExpiryValidationTest.signed(environment.getRequiredProperty("app.jwt.secret"),donorEmail,Instant.now().minusSeconds(60));
            assertEquals(401, call(HttpMethod.GET, "/api/auth/me", null, expired).getStatusCode().value());

            long before = database.queryForObject("SELECT COUNT(*) FROM users", Long.class);
            environment.getPropertySources().addFirst(new MapPropertySource("disabledRegistrationTest", Map.of("app.allow-registration", "false")));
            try {
                ResponseEntity<String> disabled = call(HttpMethod.POST, "/api/auth/register", donor, null);
                assertEquals(503, disabled.getStatusCode().value());
                assertEquals("Registration is unavailable in this environment.", body(disabled).path("error").asText());
                assertEquals(before, database.queryForObject("SELECT COUNT(*) FROM users", Long.class));
            } finally { environment.getPropertySources().remove("disabledRegistrationTest"); }
        } finally {
            // Delete only this run's generated fictional identities, including failed-write probes.
            for (String prefix : new String[]{"donor-", "ngo-", "duplicate-", "invalid-"}) {
                database.update("DELETE FROM users WHERE email = ?", prefix + suffix + "@example.invalid");
            }
        }
    }

    private ResponseEntity<String> call(HttpMethod method, String path, Object payload, String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) headers.setBearerAuth(token);
        return http.exchange("http://127.0.0.1:" + port + path, method, new HttpEntity<>(payload, headers), String.class);
    }
    private JsonNode body(ResponseEntity<String> response) throws Exception { return json.readTree(response.getBody()); }
    private void assertNoPassword(JsonNode value) {
        assertFalse(value.has("password")); assertFalse(value.has("passwordHash")); assertFalse(value.has("password_hash"));
        if (value.has("user")) assertNoPassword(value.get("user"));
    }
}
