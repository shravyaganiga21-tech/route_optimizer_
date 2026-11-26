package com.college.routeoptimizer.dto;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.DpRow;
import java.math.BigDecimal;
import java.util.List;

public record RouteOptimizationResponse(
		String algorithmName,
		BigDecimal minimumCost,
		List<String> route,
		int edgesTraversed,
		long executionTimeNanos,
		List<DpRow> dpTable) {
}
