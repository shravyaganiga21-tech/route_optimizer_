package com.college.routeoptimizer.service;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath;
import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.Edge;
import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.Result;
import com.college.routeoptimizer.dto.RouteEdgeRequest;
import com.college.routeoptimizer.dto.RouteOptimizationRequest;
import com.college.routeoptimizer.dto.RouteOptimizationResponse;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RouteOptimizationService {

	private final MultistageGraphShortestPath algorithm;

	public RouteOptimizationService(MultistageGraphShortestPath algorithm) {
		this.algorithm = algorithm;
	}

	public RouteOptimizationResponse optimize(RouteOptimizationRequest request) {
		List<Edge> edges = request.edges().stream()
				.map(this::toEdge)
				.toList();
		Result result = algorithm.calculate(request.stages(), request.source(), request.destination(), edges);

		return new RouteOptimizationResponse(
				result.algorithmName(),
				result.minimumCost(),
				result.route(),
				result.edgesTraversed(),
				result.executionTimeNanos(),
				result.dpTable());
	}

	private Edge toEdge(RouteEdgeRequest request) {
		return new Edge(request.from(), request.to(), request.cost());
	}
}
