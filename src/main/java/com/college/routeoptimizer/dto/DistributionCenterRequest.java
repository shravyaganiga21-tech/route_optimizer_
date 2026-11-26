package com.college.routeoptimizer.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record DistributionCenterRequest(
		@NotBlank String name,
		@NotBlank String city,
		@NotBlank String type,
		@NotNull @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
		@NotNull @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
		@NotNull @Positive Integer stage,
		@NotNull @PositiveOrZero Integer capacity,
		@NotBlank String status,
		@Size(max = 1000) String description) {
}
