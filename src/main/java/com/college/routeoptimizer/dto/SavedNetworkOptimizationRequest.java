package com.college.routeoptimizer.dto;

import jakarta.validation.constraints.NotBlank;

public record SavedNetworkOptimizationRequest(
		@NotBlank String sourceCenterId,
		@NotBlank String destinationCenterId) {
}
