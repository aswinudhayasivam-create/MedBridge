package com.medbridge.repository;
import com.medbridge.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    // Explicit single-table current reads avoid Hibernate-generated joined locking
    // statements (the nullable inverse NGO profile is not part of the lock).
    // Both callers run in a write transaction, keeping the user row locked
    // through password verification/session issuance or recovery/reset.
    @Query(value="SELECT u.* FROM users u WHERE LOWER(u.email)=LOWER(:email) FOR UPDATE", nativeQuery=true)
    Optional<User> findLockedByEmailIgnoreCase(@Param("email") String email);
    @Query(value="SELECT u.* FROM users u WHERE u.user_id=:id FOR UPDATE", nativeQuery=true)
    Optional<User> findLockedById(@Param("id") Long id);
}
