package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.TransportationRoute;
import java.util.List;
import java.util.Optional;

public interface TransportationRouteRepository {

	void create(TransportationRoute route);

	void update(TransportationRoute route);

	Optional<TransportationRoute> findById(String id);

	List<TransportationRoute> findAll();

	boolean existsDirectedEdge(String sourceCenterId, String destinationCenterId, String excludingRouteId);

	void deleteById(String id);
}
