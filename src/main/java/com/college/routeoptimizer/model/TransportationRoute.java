package com.college.routeoptimizer.model;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

public record TransportationRoute(
		String id,
		String sourceCenterId,
		String destinationCenterId,
		BigDecimal cost,
		Long estimatedTravelTimeMinutes,
		String transportationType,
		String notes,
		LocalTime departureTime,
		List<DayOfWeek> operatingDays) {

	public TransportationRoute {
		operatingDays = operatingDays == null ? List.of() : List.copyOf(operatingDays);
	}
}
