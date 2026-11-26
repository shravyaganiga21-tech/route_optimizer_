package com.college.routeoptimizer.service;

import com.college.routeoptimizer.dto.TransportationRouteRequest;
import com.college.routeoptimizer.exception.DuplicateRouteException;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.util.List;
import java.time.DayOfWeek;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class TransportationRouteService {

	private final TransportationRouteRepository routeRepository;
	private final DistributionCenterRepository centerRepository;

	public TransportationRouteService(
			TransportationRouteRepository routeRepository,
			DistributionCenterRepository centerRepository) {
		this.routeRepository = routeRepository;
		this.centerRepository = centerRepository;
	}

	public TransportationRoute create(TransportationRouteRequest request) {
		validateConnection(request, null);
		TransportationRoute route = toRoute(UUID.randomUUID().toString(), request);
		routeRepository.create(route);
		return route;
	}

	public TransportationRoute findById(String id) {
		return routeRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Transportation route not found: " + id));
	}

	public List<TransportationRoute> findAll() {
		return routeRepository.findAll();
	}

	public TransportationRoute update(String id, TransportationRouteRequest request) {
		findById(id);
		validateConnection(request, id);
		TransportationRoute route = toRoute(id, request);
		routeRepository.update(route);
		return route;
	}

	public TransportationRoute restore(String id, TransportationRouteRequest request) {
		if (routeRepository.findById(id).isPresent()) {
			throw new IllegalArgumentException("Transportation route already exists: " + id);
		}
		validateConnection(request, id);
		TransportationRoute route = toRoute(id, request);
		routeRepository.create(route);
		return route;
	}

	public void delete(String id) {
		findById(id);
		routeRepository.deleteById(id);
	}

	private void validateConnection(TransportationRouteRequest request, String excludingRouteId) {
		List<DayOfWeek> operatingDays = request.operatingDays() == null ? List.of() : request.operatingDays();
		if ((request.departureTime() == null) != operatingDays.isEmpty()) {
			throw new IllegalArgumentException("Set both a departure time and at least one operating day.");
		}
		if (operatingDays.stream().distinct().count() != operatingDays.size()) {
			throw new IllegalArgumentException("Operating days must not contain duplicates.");
		}
		if (request.sourceCenterId().equals(request.destinationCenterId())) {
			throw new IllegalArgumentException("A route must connect two different centers.");
		}

		DistributionCenter source = centerRepository.findById(request.sourceCenterId())
				.orElseThrow(() -> new ResourceNotFoundException(
						"Source center not found: " + request.sourceCenterId()));
		DistributionCenter destination = centerRepository.findById(request.destinationCenterId())
				.orElseThrow(() -> new ResourceNotFoundException(
						"Destination center not found: " + request.destinationCenterId()));

		if (source.stage() >= destination.stage()) {
			throw new IllegalArgumentException("A route must point to a center in a later stage.");
		}
		if (routeRepository.existsDirectedEdge(
				request.sourceCenterId(),
				request.destinationCenterId(),
				excludingRouteId)) {
			throw new DuplicateRouteException(request.sourceCenterId(), request.destinationCenterId());
		}
	}

	private TransportationRoute toRoute(String id, TransportationRouteRequest request) {
		return new TransportationRoute(
				id,
				request.sourceCenterId(),
				request.destinationCenterId(),
				request.cost(),
				request.estimatedTravelTimeMinutes(),
				request.transportationType() == null ? null : request.transportationType().trim(),
				request.notes() == null ? null : request.notes().trim(),
				request.departureTime(),
				request.operatingDays() == null ? List.of() : request.operatingDays().stream().distinct().sorted().toList());
	}
}
