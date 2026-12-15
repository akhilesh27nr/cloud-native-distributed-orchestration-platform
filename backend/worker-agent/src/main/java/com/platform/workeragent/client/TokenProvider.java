package com.platform.workeragent.client;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class TokenProvider {
    private static final Logger log = LoggerFactory.getLogger(TokenProvider.class);

    private final SecretKey key;
    private final String workerKey;

    public TokenProvider(@Value("${platform.worker.secret:default-secret-key-that-is-at-least-32-bytes-long}") String secret,
                         @Value("${platform.worker.key:worker-local-1}") String workerKey) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.workerKey = workerKey;
    }

    public synchronized String getToken() {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + 86400000L);

        return Jwts.builder()
                .subject(workerKey)
                .claim("role", "WORKER")
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }
}
