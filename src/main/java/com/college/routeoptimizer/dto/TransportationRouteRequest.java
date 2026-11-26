package com.college.routeoptimizer.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

public record TransportationRouteRequest(
		@NotBlank String sourceCenterId,
		@NotBlank String destinationCenterId,
		@NotNull @DecimalMin("0.0") BigDecimal cost,
		@Positive Long estimatedTravelTimeMinutes,
		@Size(max = 80) String transportationType,
		@Size(max = 1000) String notes,
		LocalTime departureTime,
		@Size(max = 7) List<DayOfWeek> operatingDays) {
}
