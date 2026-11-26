package com.college.routeoptimizer.algorithm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class MultistageGraphShortestPathTests {

	private final MultistageGraphShortestPath algorithm = new MultistageGraphShortestPath();

	@Test
	void calculatesTheDocumentedSampleNetwork() {
		MultistageGraphShortestPath.Result result = algorithm.calculate(
				List.of(List.of("A"), List.of("B", "C"), List.of("D"), List.of("E")),
				"A",
				"E",
				List.of(
						edge("A", "B", "400"),
						edge("A", "C", "200"),
						edge("B", "D", "500"),
						edge("C", "D", "300"),
						edge("C", "E", "800"),
						edge("D", "E", "200")));

		assertEquals(new BigDecimal("700"), result.minimumCost());
		assertEquals(List.of("A", "C", "D", "E"), result.route());
		assertEquals(3, result.edgesTraversed());
		assertEquals(5, result.dpTable().size());
	}

	@Test
	void returnsNullForVerticesThatCannotReachTheDestination() {
		MultistageGraphShortestPath.Result result = algorithm.calculate(
				List.of(List.of("A"), List.of("B", "C"), List.of("D")),
				"A",
				"D",
				List.of(edge("A", "B", "2"), edge("B", "D", "3")));

		assertEquals(new BigDecimal("5"), result.minimumCost());
		assertNull(result.dpTable().get(2).minimumRemainingCost());
	}

	@Test
	void rejectsAConnectionThatDoesNotAdvanceStages() {
		assertThrows(IllegalArgumentException.class, () -> algorithm.calculate(
				List.of(List.of("A", "B"), List.of("C")),
				"A",
				"C",
				List.of(edge("A", "B", "1"), edge("A", "C", "2"))));
	}

	@Test
	void rejectsNegativeTransportationCosts() {
		assertThrows(IllegalArgumentException.class, () -> algorithm.calculate(
				List.of(List.of("A"), List.of("B")),
				"A",
				"B",
				List.of(edge("A", "B", "-1"))));
	}

	@Test
	void rejectsAnUnreachableDestination() {
		assertThrows(IllegalArgumentException.class, () -> algorithm.calculate(
				List.of(List.of("A"), List.of("B")),
				"A",
				"B",
				List.of()));
	}

	@Test
	void rejectsUsingTheSameVertexAsSourceAndDestination() {
		assertThrows(IllegalArgumentException.class, () -> algorithm.calculate(
				List.of(List.of("A"), List.of("B")),
				"A",
				"A",
				List.of(edge("A", "B", "1"))));
	}

	private MultistageGraphShortestPath.Edge edge(String from, String to, String cost) {
		return new MultistageGraphShortestPath.Edge(from, to, new BigDecimal(cost));
	}
}
