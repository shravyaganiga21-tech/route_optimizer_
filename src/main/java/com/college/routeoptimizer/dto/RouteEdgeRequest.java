package com.college.routeoptimizer.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record RouteEdgeRequest(
		@NotBlank String from,
		@NotBlank String to,
		@NotNull @DecimalMin("0.0") BigDecimal cost) {
}
