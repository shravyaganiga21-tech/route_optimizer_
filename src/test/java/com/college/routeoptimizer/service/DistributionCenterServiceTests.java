package com.college.routeoptimizer.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.college.routeoptimizer.dto.DistributionCenterRequest;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class DistributionCenterServiceTests {

	private final DistributionCenterRepository repository = mock(DistributionCenterRepository.class);
	private final TransportationRouteRepository routeRepository = mock(TransportationRouteRepository.class);
	private final DistributionCenterService service =
			new DistributionCenterService(repository, routeRepository);

	@Test
	void createsCenterWithGeneratedId() {
		DistributionCenter center = service.create(request());

		assertNotNull(center.id());
		assertEquals("North Hub", center.name());
		verify(repository).create(center);
	}

	@Test
	void rejectsUpdatingAMissingCenter() {
		when(repository.findById("missing")).thenReturn(Optional.empty());

		assertThrows(ResourceNotFoundException.class, () -> service.update("missing", request()));
		verify(repository).findById("missing");
	}

	private DistributionCenterRequest request() {
		return new DistributionCenterRequest(
				" North Hub ",
				"Delhi",
				"Warehouse",
				28.6139,
				77.2090,
				1,
				1000,
				"Active",
				"Primary hub");
	}
}
