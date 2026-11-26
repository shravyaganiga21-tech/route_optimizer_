package com.college.routeoptimizer.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.college.routeoptimizer.dto.TransportationRouteRequest;
import com.college.routeoptimizer.exception.DuplicateRouteException;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TransportationRouteServiceTests {

	private final TransportationRouteRepository routeRepository = mock(TransportationRouteRepository.class);
	private final DistributionCenterRepository centerRepository = mock(DistributionCenterRepository.class);
	private final TransportationRouteService service =
			new TransportationRouteService(routeRepository, centerRepository);

	@Test
	void createsRouteBetweenCentersInForwardStages() {
		when(centerRepository.findById("source")).thenReturn(Optional.of(center("source", 1)));
		when(centerRepository.findById("destination")).thenReturn(Optional.of(center("destination", 3)));
		when(routeRepository.existsDirectedEdge("source", "destination", null)).thenReturn(false);

		TransportationRoute route = service.create(request());

		assertEquals("source", route.sourceCenterId());
		assertEquals("destination", route.destinationCenterId());
		assertEquals(new BigDecimal("12.50"), route.cost());
		verify(routeRepository).create(route);
	}

	@Test
	void rejectsRouteThatDoesNotAdvanceStages() {
		when(centerRepository.findById("source")).thenReturn(Optional.of(center("source", 3)));
		when(centerRepository.findById("destination")).thenReturn(Optional.of(center("destination", 1)));

		assertThrows(IllegalArgumentException.class, () -> service.create(request()));
	}

	@Test
	void rejectsDuplicateDirectedRoutes() {
		when(centerRepository.findById("source")).thenReturn(Optional.of(center("source", 1)));
		when(centerRepository.findById("destination")).thenReturn(Optional.of(center("destination", 2)));
		when(routeRepository.existsDirectedEdge("source", "destination", null)).thenReturn(true);

		assertThrows(DuplicateRouteException.class, () -> service.create(request()));
	}

	@Test
	void createsRouteWithSortedWeeklySchedule() {
		when(centerRepository.findById("source")).thenReturn(Optional.of(center("source", 1)));
		when(centerRepository.findById("destination")).thenReturn(Optional.of(center("destination", 2)));
		when(routeRepository.existsDirectedEdge("source", "destination", null)).thenReturn(false);
		TransportationRouteRequest scheduled = request(
				LocalTime.of(8, 30),
				List.of(DayOfWeek.FRIDAY, DayOfWeek.MONDAY));

		TransportationRoute route = service.create(scheduled);

		assertEquals(LocalTime.of(8, 30), route.departureTime());
		assertEquals(List.of(DayOfWeek.MONDAY, DayOfWeek.FRIDAY), route.operatingDays());
	}

	@Test
	void rejectsScheduleWithoutBothTimeAndDays() {
		TransportationRouteRequest incompleteSchedule = request(LocalTime.of(8, 30), List.of());

		assertThrows(IllegalArgumentException.class, () -> service.create(incompleteSchedule));
	}

	@Test
	void restoresDeletedRouteWithItsOriginalId() {
		when(routeRepository.findById("stable-route-id")).thenReturn(Optional.empty());
		when(centerRepository.findById("source")).thenReturn(Optional.of(center("source", 1)));
		when(centerRepository.findById("destination")).thenReturn(Optional.of(center("destination", 2)));
		when(routeRepository.existsDirectedEdge("source", "destination", "stable-route-id")).thenReturn(false);

		TransportationRoute route = service.restore("stable-route-id", request());

		assertEquals("stable-route-id", route.id());
		verify(routeRepository).create(route);
	}

	private TransportationRouteRequest request() {
		return request(null, List.of());
	}

	private TransportationRouteRequest request(LocalTime departureTime, List<DayOfWeek> operatingDays) {
		return new TransportationRouteRequest(
				"source",
				"destination",
				new BigDecimal("12.50"),
				60L,
				"Truck",
				"Test route",
				departureTime,
				operatingDays);
	}

	private DistributionCenter center(String id, int stage) {
		return new DistributionCenter(id, id, "City", "Warehouse", 0, 0, stage, 100, "Active", null);
	}
}
