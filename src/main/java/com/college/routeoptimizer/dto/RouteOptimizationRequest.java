package com.college.routeoptimizer.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record RouteOptimizationRequest(
		@NotEmpty List<@NotEmpty List<@NotBlank String>> stages,
		@NotBlank String source,
		@NotBlank String destination,
		@NotNull List<@Valid RouteEdgeRequest> edges) {
}
