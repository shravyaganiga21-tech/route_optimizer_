package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.DistributionCenter;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "false", matchIfMissing = true)
public class InMemoryDistributionCenterRepository implements DistributionCenterRepository {

	private final Map<String, DistributionCenter> centers = new ConcurrentHashMap<>();

	public InMemoryDistributionCenterRepository() {
	}

	@Override
	public void create(DistributionCenter center) {
		centers.put(center.id(), center);
	}

	@Override
	public void update(DistributionCenter center) {
		centers.put(center.id(), center);
	}

	@Override
	public Optional<DistributionCenter> findById(String id) {
		return Optional.ofNullable(centers.get(id));
	}

	@Override
	public List<DistributionCenter> findAll() {
		return List.copyOf(centers.values());
	}

	@Override
	public void deleteById(String id) {
		centers.remove(id);
	}
}
