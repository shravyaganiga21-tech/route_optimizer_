package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.dto.RouteOptimizationRequest;
import com.college.routeoptimizer.dto.RouteOptimizationResponse;
import com.college.routeoptimizer.service.RouteOptimizationService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;

@RestController
@RequestMapping("/api/optimizer")
public class RouteOptimizationController {

	private final RouteOptimizationService routeOptimizationService;

	public RouteOptimizationController(RouteOptimizationService routeOptimizationService) {
		this.routeOptimizationService = routeOptimizationService;
	}

	@PostMapping("/calculate")
	public RouteOptimizationResponse calculate(@Valid @RequestBody RouteOptimizationRequest request) {
		return routeOptimizationService.optimize(request);
	}

	@PostMapping("/validate")
	public Map<String, Object> validateRequest(@Valid @RequestBody RouteOptimizationRequest request) {
		RouteOptimizationResponse result = routeOptimizationService.optimize(request);
		return Map.of(
				"valid", true,
				"reachable", true,
				"minimumCost", result.minimumCost(),
				"route", result.route());
	}
}
