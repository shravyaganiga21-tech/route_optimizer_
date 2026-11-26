package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.TransportationRoute;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "false", matchIfMissing = true)
public class InMemoryTransportationRouteRepository implements TransportationRouteRepository {

	private final Map<String, TransportationRoute> routes = new ConcurrentHashMap<>();

	public InMemoryTransportationRouteRepository() {
	}

	@Override
	public void create(TransportationRoute route) {
		routes.put(route.id(), route);
	}

	@Override
	public void update(TransportationRoute route) {
		routes.put(route.id(), route);
	}

	@Override
	public Optional<TransportationRoute> findById(String id) {
		return Optional.ofNullable(routes.get(id));
	}

	@Override
	public List<TransportationRoute> findAll() {
		return List.copyOf(routes.values());
	}

	@Override
	public boolean existsDirectedEdge(String sourceCenterId, String destinationCenterId, String excludingRouteId) {
		return routes.values().stream()
				.filter(route -> !route.id().equals(excludingRouteId))
				.anyMatch(route -> route.sourceCenterId().equals(sourceCenterId)
						&& route.destinationCenterId().equals(destinationCenterId));
	}

	@Override
	public void deleteById(String id) {
		routes.remove(id);
	}
}
