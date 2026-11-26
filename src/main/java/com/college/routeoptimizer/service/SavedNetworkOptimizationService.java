package com.college.routeoptimizer.service;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath;
import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.Edge;
import com.college.routeoptimizer.dto.SavedNetworkOptimizationRequest;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.RouteCalculationRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class SavedNetworkOptimizationService {

	private final DistributionCenterRepository centerRepository;
	private final TransportationRouteRepository routeRepository;
	private final RouteCalculationRepository calculationRepository;
	private final MultistageGraphShortestPath algorithm;

	public SavedNetworkOptimizationService(
			DistributionCenterRepository centerRepository,
			TransportationRouteRepository routeRepository,
			RouteCalculationRepository calculationRepository,
			MultistageGraphShortestPath algorithm) {
		this.centerRepository = centerRepository;
		this.routeRepository = routeRepository;
		this.calculationRepository = calculationRepository;
		this.algorithm = algorithm;
	}

	public RouteCalculation calculate(SavedNetworkOptimizationRequest request) {
		List<DistributionCenter> centers = centerRepository.findAll();
		Map<String, DistributionCenter> centersById = centers.stream()
				.collect(Collectors.toMap(DistributionCenter::id, Function.identity()));
		if (!centersById.containsKey(request.sourceCenterId())) {
			throw new ResourceNotFoundException("Source center not found: " + request.sourceCenterId());
		}
		if (!centersById.containsKey(request.destinationCenterId())) {
			throw new ResourceNotFoundException("Destination center not found: " + request.destinationCenterId());
		}

		Map<Integer, List<String>> verticesByStage = new TreeMap<>();
		for (DistributionCenter center : centers) {
			verticesByStage.computeIfAbsent(center.stage(), ignored -> new ArrayList<>()).add(center.id());
		}
		List<List<String>> stages = verticesByStage.values().stream()
				.map(List::copyOf)
				.toList();

		List<Edge> edges = routeRepository.findAll().stream()
				.map(route -> toEdge(route, centersById))
				.toList();
		var result = algorithm.calculate(
				stages,
				request.sourceCenterId(),
				request.destinationCenterId(),
				edges);
		RouteCalculation calculation = new RouteCalculation(
				UUID.randomUUID().toString(),
				request.sourceCenterId(),
				request.destinationCenterId(),
				result.route(),
				result.minimumCost(),
				result.algorithmName(),
				result.edgesTraversed(),
				result.executionTimeNanos(),
				Instant.now(),
				result.dpTable());
		calculationRepository.save(calculation);
		return calculation;
	}

	private Edge toEdge(TransportationRoute route, Map<String, DistributionCenter> centersById) {
		if (!centersById.containsKey(route.sourceCenterId())
				|| !centersById.containsKey(route.destinationCenterId())) {
			throw new IllegalStateException("Transportation route refers to a missing center: " + route.id());
		}
		return new Edge(route.sourceCenterId(), route.destinationCenterId(), route.cost());
	}
}
