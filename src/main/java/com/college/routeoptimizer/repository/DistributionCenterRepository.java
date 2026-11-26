package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.DistributionCenter;
import java.util.List;
import java.util.Optional;

public interface DistributionCenterRepository {

	void create(DistributionCenter center);

	void update(DistributionCenter center);

	Optional<DistributionCenter> findById(String id);

	List<DistributionCenter> findAll();

	void deleteById(String id);
}
