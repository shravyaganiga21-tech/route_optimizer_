package com.college.routeoptimizer.service;

import com.college.routeoptimizer.dto.DistributionCenterRequest;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class DistributionCenterService {

	private final DistributionCenterRepository repository;
	private final TransportationRouteRepository routeRepository;

	public DistributionCenterService(
			DistributionCenterRepository repository,
			TransportationRouteRepository routeRepository) {
		this.repository = repository;
		this.routeRepository = routeRepository;
	}

	public DistributionCenter create(DistributionCenterRequest request) {
		DistributionCenter center = toCenter(UUID.randomUUID().toString(), request);
		repository.create(center);
		return center;
	}

	public DistributionCenter findById(String id) {
		return repository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Distribution center not found: " + id));
	}

	public List<DistributionCenter> findAll() {
		return repository.findAll();
	}

	public DistributionCenter update(String id, DistributionCenterRequest request) {
		findById(id);
		DistributionCenter center = toCenter(id, request);
		repository.update(center);
		return center;
	}

	public DistributionCenter restore(String id, DistributionCenterRequest request) {
		if (repository.findById(id).isPresent()) {
			throw new IllegalArgumentException("Distribution center already exists: " + id);
		}
		DistributionCenter center = toCenter(id, request);
		repository.create(center);
		return center;
	}

	public void delete(String id) {
		findById(id);
		boolean hasReferences = routeRepository.findAll().stream()
				.anyMatch(route -> route.sourceCenterId().equals(id)
						|| route.destinationCenterId().equals(id));
		if (hasReferences) {
			throw new IllegalArgumentException(
					"Cannot delete this center while transportation routes reference it.");
		}
		repository.deleteById(id);
	}

	private DistributionCenter toCenter(String id, DistributionCenterRequest request) {
		return new DistributionCenter(
				id,
				request.name().trim(),
				request.city().trim(),
				request.type().trim(),
				request.latitude(),
				request.longitude(),
				request.stage(),
				request.capacity(),
				request.status().trim(),
				request.description() == null ? null : request.description().trim());
	}
}
