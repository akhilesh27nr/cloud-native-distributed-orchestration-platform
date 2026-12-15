package com.platform.cellrouter.domain;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.OffsetDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CellRegistration implements Serializable {
    private String cellId;
    private String cellUrl;
    private String region;
    private String status;
    private OffsetDateTime heartbeatAt;
}
