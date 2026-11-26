package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.RouteCalculation;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "false", matchIfMissing = true)
public class InMemoryRouteCalculationRepository implements RouteCalculationRepository {

	private final Map<String, RouteCalculation> calculations = new ConcurrentHashMap<>();

	@Override
	public void save(RouteCalculation calculation) {
		calculations.put(calculation.id(), calculation);
	}

	@Override
	public Optional<RouteCalculation> findById(String id) {
		return Optional.ofNullable(calculations.get(id));
	}

	@Override
	public List<RouteCalculation> findAll() {
		return List.copyOf(calculations.values());
	}

	@Override
	public void deleteById(String id) {
		calculations.remove(id);
	}
}
