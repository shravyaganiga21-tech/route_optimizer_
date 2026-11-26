package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.RouteCalculation;
import java.util.List;
import java.util.Optional;

public interface RouteCalculationRepository {

	void save(RouteCalculation calculation);

	Optional<RouteCalculation> findById(String id);

	List<RouteCalculation> findAll();

	void deleteById(String id);
}
