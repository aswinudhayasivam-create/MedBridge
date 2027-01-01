package com.medbridge.repository;

import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import java.util.Locale;
import static org.junit.jupiter.api.Assertions.*;

class UserRowLockContractTest {
    @Test void authLocksUseExplicitSingleTableCurrentReads() throws Exception {
        for (var method : new java.lang.reflect.Method[]{
            UserRepository.class.getMethod("findLockedByEmailIgnoreCase", String.class),
            UserRepository.class.getMethod("findLockedById", Long.class)}) {
            Query query = method.getAnnotation(Query.class);
            assertNotNull(query);
            assertTrue(query.nativeQuery());
            String sql = query.value().toUpperCase(Locale.ROOT);
            assertTrue(sql.contains("FROM USERS U"));
            assertTrue(sql.endsWith("FOR UPDATE"));
            assertFalse(sql.contains("JOIN"));
            assertNull(method.getAnnotation(Lock.class));
        }
    }
}
