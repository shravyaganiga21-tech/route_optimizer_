package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.service.DistributionCenterService;
import com.college.routeoptimizer.service.RouteHistoryService;
import com.college.routeoptimizer.service.TransportationRouteService;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

	private final DistributionCenterService centerService;
	private final TransportationRouteService routeService;
	private final RouteHistoryService historyService;

	public AnalyticsController(
			DistributionCenterService centerService,
			TransportationRouteService routeService,
			RouteHistoryService historyService) {
		this.centerService = centerService;
		this.routeService = routeService;
		this.historyService = historyService;
	}

	@GetMapping("/overview")
	public Map<String, Object> overview() {
		var history = historyService.findAll();
		var costs = history.stream()
				.map(RouteCalculation::minimumCost)
				.filter(cost -> cost != null)
				.toList();
		var average = costs.isEmpty()
				? BigDecimal.ZERO
				: costs.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
						.divide(BigDecimal.valueOf(costs.size()), 2, java.math.RoundingMode.HALF_UP);

		Map<String, Object> result = new LinkedHashMap<>();
		result.put("totalDistributionCenters", centerService.findAll().size());
		result.put("totalTransportationConnections", routeService.findAll().size());
		result.put("totalCalculations", history.size());
		result.put("averageTransportationCost", average);
		result.put("lowestRecordedCost", costs.stream().min(Comparator.naturalOrder()).orElse(BigDecimal.ZERO));
		result.put("highestRecordedCost", costs.stream().max(Comparator.naturalOrder()).orElse(BigDecimal.ZERO));
		return result;
	}

	@GetMapping("/cost-trends")
	public Object costTrends() {
		return historyService.findAll().stream()
				.sorted((left, right) -> left.calculatedAt().compareTo(right.calculatedAt()))
				.map(calculation -> Map.of(
						"calculatedAt", calculation.calculatedAt(),
						"minimumCost", calculation.minimumCost()))
				.toList();
	}

	@GetMapping("/route-comparison")
	public Object routeComparison() {
		return historyService.findAll().stream()
				.collect(Collectors.groupingBy(
						calculation -> calculation.sourceCenterId() + " -> " + calculation.destinationCenterId(),
						Collectors.counting()))
				.entrySet().stream()
				.sorted(Map.Entry.<String, Long>comparingByValue().reversed())
				.collect(Collectors.toMap(
						Map.Entry::getKey,
						Map.Entry::getValue,
						(left, right) -> left,
						LinkedHashMap::new));
	}

	@GetMapping("/center-usage")
	public Object centerUsage() {
		Map<String, Long> usage = new LinkedHashMap<>();
		historyService.findAll().forEach(calculation -> {
			calculation.optimalPath().forEach(centerId ->
					usage.merge(centerId, 1L, Long::sum));
		});
		return usage.entrySet().stream()
				.sorted(Map.Entry.<String, Long>comparingByValue().reversed())
				.collect(Collectors.toMap(
						Map.Entry::getKey,
						Map.Entry::getValue,
						(left, right) -> left,
						LinkedHashMap::new));
	}
}
