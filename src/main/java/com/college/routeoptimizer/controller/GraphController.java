package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.service.DistributionCenterService;
import com.college.routeoptimizer.service.TransportationRouteService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/graph")
public class GraphController {

	private final DistributionCenterService centerService;
	private final TransportationRouteService routeService;

	public GraphController(
			DistributionCenterService centerService,
			TransportationRouteService routeService) {
		this.centerService = centerService;
		this.routeService = routeService;
	}

	@GetMapping
	public Map<String, Object> graph() {
		Map<String, Object> graph = new LinkedHashMap<>();
		graph.put("vertices", centerService.findAll());
		graph.put("edges", routeService.findAll());
		return graph;
	}

	@GetMapping("/stages")
	public Map<Integer, List<DistributionCenter>> stages() {
		Map<Integer, List<DistributionCenter>> result = new TreeMap<>();
		for (DistributionCenter center : centerService.findAll()) {
			result.computeIfAbsent(center.stage(), ignored -> new java.util.ArrayList<>()).add(center);
		}
		return result;
	}
}
