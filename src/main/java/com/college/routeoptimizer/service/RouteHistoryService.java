package com.college.routeoptimizer.service;

import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.repository.RouteCalculationRepository;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RouteHistoryService {

	private final RouteCalculationRepository repository;

	public RouteHistoryService(RouteCalculationRepository repository) {
		this.repository = repository;
	}

	public List<RouteCalculation> findAll() {
		return repository.findAll();
	}

	public RouteCalculation findById(String id) {
		return repository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Route calculation not found: " + id));
	}

	public void delete(String id) {
		findById(id);
		repository.deleteById(id);
	}
}
