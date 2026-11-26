package com.college.routeoptimizer.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath;
import com.college.routeoptimizer.dto.SavedNetworkOptimizationRequest;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.RouteCalculationRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class SavedNetworkOptimizationServiceTests {

	private final DistributionCenterRepository centerRepository = mock(DistributionCenterRepository.class);
	private final TransportationRouteRepository routeRepository = mock(TransportationRouteRepository.class);
	private final RouteCalculationRepository calculationRepository = mock(RouteCalculationRepository.class);
	private final SavedNetworkOptimizationService service = new SavedNetworkOptimizationService(
			centerRepository,
			routeRepository,
			calculationRepository,
			new MultistageGraphShortestPath());

	@Test
	void optimizesUsingFirestoreCentersAndRoutes() {
		when(centerRepository.findAll()).thenReturn(List.of(
				center("A", 1),
				center("B", 2),
				center("C", 2),
				center("D", 3),
				center("E", 4)));
		when(routeRepository.findAll()).thenReturn(List.of(
				route("A", "B", "400"),
				route("A", "C", "200"),
				route("B", "D", "500"),
				route("C", "D", "300"),
				route("C", "E", "800"),
				route("D", "E", "200")));

		RouteCalculation result = service.calculate(
				new SavedNetworkOptimizationRequest("A", "E"));

		assertEquals(new BigDecimal("700"), result.minimumCost());
		assertEquals(List.of("A", "C", "D", "E"), result.optimalPath());
		verify(calculationRepository).save(result);
	}

	private DistributionCenter center(String id, int stage) {
		return new DistributionCenter(id, id, "City", "Warehouse", 0, 0, stage, 100, "Active", null);
	}

	private TransportationRoute route(String source, String destination, String cost) {
		return new TransportationRoute(
				source + "-" + destination,
				source,
				destination,
				new BigDecimal(cost),
				null,
				null,
				null,
				null,
				List.of());
	}
}
