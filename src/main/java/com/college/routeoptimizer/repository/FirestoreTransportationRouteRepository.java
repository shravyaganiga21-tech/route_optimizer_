package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.exception.DuplicateRouteException;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.college.routeoptimizer.model.TransportationRoute;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.Query;
import com.google.cloud.firestore.QuerySnapshot;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirestoreTransportationRouteRepository implements TransportationRouteRepository {

	private static final String COLLECTION = "transportation_routes";

	private final Firestore firestore;
	private final FirestoreOperations operations;

	public FirestoreTransportationRouteRepository(Firestore firestore, FirestoreOperations operations) {
		this.firestore = firestore;
		this.operations = operations;
	}

	@Override
	public void create(TransportationRoute route) {
		CollectionReference collection = firestore.collection(COLLECTION);
		Query edgeQuery = directedEdgeQuery(collection, route.sourceCenterId(), route.destinationCenterId());
		operations.await(firestore.runTransaction(transaction -> {
			QuerySnapshot matchingRoutes = transaction.get(edgeQuery).get();
			if (!matchingRoutes.isEmpty()) {
				throw new DuplicateRouteException(route.sourceCenterId(), route.destinationCenterId());
			}
			transaction.create(collection.document(route.id()), toDocument(route));
			return null;
		}));
	}

	@Override
	public void update(TransportationRoute route) {
		CollectionReference collection = firestore.collection(COLLECTION);
		DocumentReference document = collection.document(route.id());
		Query edgeQuery = directedEdgeQuery(collection, route.sourceCenterId(), route.destinationCenterId());
		operations.await(firestore.runTransaction(transaction -> {
			DocumentSnapshot current = transaction.get(document).get();
			if (!current.exists()) {
				throw new ResourceNotFoundException("Transportation route not found: " + route.id());
			}
			QuerySnapshot matchingRoutes = transaction.get(edgeQuery).get();
			boolean duplicateExists = matchingRoutes.getDocuments().stream()
					.anyMatch(match -> !match.getId().equals(route.id()));
			if (duplicateExists) {
				throw new DuplicateRouteException(route.sourceCenterId(), route.destinationCenterId());
			}
			transaction.update(document, toDocument(route));
			return null;
		}));
	}

	@Override
	public Optional<TransportationRoute> findById(String id) {
		DocumentSnapshot document = operations.await(firestore.collection(COLLECTION).document(id).get());
		return document.exists() ? Optional.of(fromDocument(document)) : Optional.empty();
	}

	@Override
	public List<TransportationRoute> findAll() {
		QuerySnapshot snapshot = operations.await(firestore.collection(COLLECTION).get());
		List<TransportationRoute> routes = new ArrayList<>();
		for (DocumentSnapshot document : snapshot.getDocuments()) {
			routes.add(fromDocument(document));
		}
		return List.copyOf(routes);
	}

	@Override
	public boolean existsDirectedEdge(String sourceCenterId, String destinationCenterId, String excludingRouteId) {
		QuerySnapshot snapshot = operations.await(directedEdgeQuery(
				firestore.collection(COLLECTION),
				sourceCenterId,
				destinationCenterId).get());
		return snapshot.getDocuments().stream().anyMatch(document -> !document.getId().equals(excludingRouteId));
	}

	@Override
	public void deleteById(String id) {
		operations.await(firestore.collection(COLLECTION).document(id).delete());
	}

	private Map<String, Object> toDocument(TransportationRoute route) {
		Map<String, Object> data = new HashMap<>();
		data.put("id", route.id());
		data.put("sourceCenterId", route.sourceCenterId());
		data.put("destinationCenterId", route.destinationCenterId());
		data.put("cost", route.cost().toPlainString());
		data.put("estimatedTravelTimeMinutes", route.estimatedTravelTimeMinutes());
		data.put("transportationType", route.transportationType());
		data.put("notes", route.notes());
		data.put("departureTime", route.departureTime() == null ? null : route.departureTime().toString());
		data.put("operatingDays", route.operatingDays().stream().map(DayOfWeek::name).toList());
		return data;
	}

	private Query directedEdgeQuery(CollectionReference collection, String sourceCenterId, String destinationCenterId) {
		return collection.whereEqualTo("sourceCenterId", sourceCenterId)
				.whereEqualTo("destinationCenterId", destinationCenterId);
	}

	private TransportationRoute fromDocument(DocumentSnapshot document) {
		Map<String, Object> data = document.getData();
		if (data == null) {
			throw new IllegalStateException("Transportation route document has no data: " + document.getId());
		}
		return new TransportationRoute(
				document.getId(),
				stringValue(data, "sourceCenterId", false),
				stringValue(data, "destinationCenterId", false),
				new BigDecimal(stringValue(data, "cost", false)),
				optionalNumber(data, "estimatedTravelTimeMinutes"),
				stringValue(data, "transportationType", true),
				stringValue(data, "notes", true),
				optionalTime(data, "departureTime"),
				operatingDays(data));
	}

	private LocalTime optionalTime(Map<String, Object> data, String field) {
		String value = stringValue(data, field, true);
		return value == null ? null : LocalTime.parse(value);
	}

	private List<DayOfWeek> operatingDays(Map<String, Object> data) {
		Object value = data.get("operatingDays");
		if (value == null) return List.of();
		if (!(value instanceof List<?> days)) {
			throw new IllegalStateException("Transportation route field must be a list: operatingDays");
		}
		return days.stream()
				.map(day -> {
					if (!(day instanceof String dayName)) {
						throw new IllegalStateException("Transportation route operating day must be text.");
					}
					return DayOfWeek.valueOf(dayName);
				})
				.toList();
	}

	private String stringValue(Map<String, Object> data, String field, boolean optional) {
		Object value = data.get(field);
		if (value instanceof String || (value == null && optional)) {
			return (String) value;
		}
		throw new IllegalStateException("Transportation route field must be text: " + field);
	}

	private Long optionalNumber(Map<String, Object> data, String field) {
		Object value = data.get(field);
		if (value == null) {
			return null;
		}
		if (value instanceof Number number) {
			return number.longValue();
		}
		throw new IllegalStateException("Transportation route field must be numeric: " + field);
	}
}
