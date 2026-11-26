package com.college.routeoptimizer.algorithm;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class MultistageGraphShortestPath {

	private static final String ALGORITHM_NAME = "Multistage Graph Shortest Path using Dynamic Programming";

	public Result calculate(
			List<List<String>> stages,
			String source,
			String destination,
			List<Edge> edges) {
		validateGraph(stages, source, destination, edges);
		long startedAt = System.nanoTime();

		Map<String, List<Edge>> outgoing = new HashMap<>();
		for (Edge edge : edges) {
			outgoing.computeIfAbsent(edge.from(), ignored -> new ArrayList<>()).add(edge);
		}

		Map<String, BigDecimal> minimumRemainingCost = new HashMap<>();
		Map<String, String> bestNextVertex = new HashMap<>();
		minimumRemainingCost.put(destination, BigDecimal.ZERO);

		for (int stage = stages.size() - 2; stage >= 0; stage--) {
			for (String vertex : stages.get(stage)) {
				BigDecimal bestCost = null;
				String bestNext = null;

				for (Edge edge : outgoing.getOrDefault(vertex, List.of())) {
					BigDecimal remainingCost = minimumRemainingCost.get(edge.to());
					if (remainingCost == null) {
						continue;
					}

					BigDecimal candidate = edge.cost().add(remainingCost);
					if (bestCost == null || candidate.compareTo(bestCost) < 0
							|| (candidate.compareTo(bestCost) == 0 && edge.to().compareTo(bestNext) < 0)) {
						bestCost = candidate;
						bestNext = edge.to();
					}
				}

				if (bestCost != null) {
					minimumRemainingCost.put(vertex, bestCost);
					bestNextVertex.put(vertex, bestNext);
				}
			}
		}

		BigDecimal totalCost = minimumRemainingCost.get(source);
		if (totalCost == null) {
			throw new IllegalArgumentException("No route connects the selected source and destination.");
		}

		List<String> route = new ArrayList<>();
		String vertex = source;
		route.add(vertex);
		while (!vertex.equals(destination)) {
			vertex = bestNextVertex.get(vertex);
			if (vertex == null) {
				throw new IllegalStateException("Could not reconstruct the minimum-cost route.");
			}
			route.add(vertex);
		}

		List<DpRow> dpTable = new ArrayList<>();
		for (int stage = 0; stage < stages.size(); stage++) {
			for (String stageVertex : stages.get(stage)) {
				dpTable.add(new DpRow(
						stage,
						stageVertex,
						minimumRemainingCost.get(stageVertex),
						bestNextVertex.get(stageVertex)));
			}
		}

		return new Result(
				ALGORITHM_NAME,
				totalCost,
				List.copyOf(route),
				route.size() - 1,
				System.nanoTime() - startedAt,
				List.copyOf(dpTable));
	}

	private void validateGraph(
			List<List<String>> stages,
			String source,
			String destination,
			List<Edge> edges) {
		if (stages == null || stages.size() < 2) {
			throw new IllegalArgumentException("At least two stages are required.");
		}
		if (edges == null) {
			throw new IllegalArgumentException("Edges are required.");
		}

		Map<String, Integer> stageByVertex = new HashMap<>();
		for (int stage = 0; stage < stages.size(); stage++) {
			List<String> vertices = stages.get(stage);
			if (vertices == null || vertices.isEmpty()) {
				throw new IllegalArgumentException("Every stage must contain at least one vertex.");
			}
			for (String vertex : vertices) {
				if (vertex == null || vertex.isBlank()) {
					throw new IllegalArgumentException("Vertex IDs must not be blank.");
				}
				if (stageByVertex.putIfAbsent(vertex, stage) != null) {
					throw new IllegalArgumentException("Vertex IDs must be unique: " + vertex);
				}
			}
		}

		if (!Integer.valueOf(0).equals(stageByVertex.get(source))) {
			throw new IllegalArgumentException("The source must be in the first stage.");
		}
		if (!Integer.valueOf(stages.size() - 1).equals(stageByVertex.get(destination))) {
			throw new IllegalArgumentException("The destination must be in the final stage.");
		}

		for (Edge edge : edges) {
			if (edge == null || edge.from() == null || edge.to() == null || edge.cost() == null) {
				throw new IllegalArgumentException("Every edge must have source, destination, and cost.");
			}
			if (edge.from().isBlank() || edge.to().isBlank()) {
				throw new IllegalArgumentException("Edge vertex IDs must not be blank.");
			}
			if (edge.cost().signum() < 0) {
				throw new IllegalArgumentException("Transportation costs must not be negative.");
			}

			Integer fromStage = stageByVertex.get(edge.from());
			Integer toStage = stageByVertex.get(edge.to());
			if (fromStage == null || toStage == null || toStage <= fromStage) {
				throw new IllegalArgumentException("Edges must connect vertices in strictly later stages.");
			}
		}

	}

	public record Edge(String from, String to, BigDecimal cost) {
	}

	public record DpRow(int stage, String vertex, BigDecimal minimumRemainingCost, String bestNextVertex) {
	}

	public record Result(
			String algorithmName,
			BigDecimal minimumCost,
			List<String> route,
			int edgesTraversed,
			long executionTimeNanos,
			List<DpRow> dpTable) {
	}
}
