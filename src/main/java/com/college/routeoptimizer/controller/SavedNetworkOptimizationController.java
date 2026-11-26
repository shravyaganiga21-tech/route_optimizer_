package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.dto.SavedNetworkOptimizationRequest;
import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.service.SavedNetworkOptimizationService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/optimizer")
public class SavedNetworkOptimizationController {

	private final SavedNetworkOptimizationService service;

	public SavedNetworkOptimizationController(SavedNetworkOptimizationService service) {
		this.service = service;
	}

	@PostMapping("/calculate-from-network")
	public RouteCalculation calculateFromNetwork(@Valid @RequestBody SavedNetworkOptimizationRequest request) {
		return service.calculate(request);
	}
}
