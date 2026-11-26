package com.college.routeoptimizer.model;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.DpRow;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record RouteCalculation(
		String id,
		String sourceCenterId,
		String destinationCenterId,
		List<String> optimalPath,
		BigDecimal minimumCost,
		String algorithmName,
		int edgesTraversed,
		long executionTimeNanos,
		Instant calculatedAt,
		List<DpRow> dpTable) {
}
