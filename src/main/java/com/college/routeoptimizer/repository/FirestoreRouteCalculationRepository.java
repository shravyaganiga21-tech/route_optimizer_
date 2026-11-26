package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath.DpRow;
import com.college.routeoptimizer.exception.FirestoreAccessException;
import com.college.routeoptimizer.model.RouteCalculation;
import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QuerySnapshot;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirestoreRouteCalculationRepository implements RouteCalculationRepository {

	private static final String COLLECTION = "route_calculations";

	private final Firestore firestore;
	private final FirestoreOperations operations;

	public FirestoreRouteCalculationRepository(Firestore firestore, FirestoreOperations operations) {
		this.firestore = firestore;
		this.operations = operations;
	}

	@Override
	public void save(RouteCalculation calculation) {
		operations.await(firestore.collection(COLLECTION)
				.document(calculation.id())
				.create(toDocument(calculation)));
	}

	@Override
	public Optional<RouteCalculation> findById(String id) {
		DocumentSnapshot document = operations.await(firestore.collection(COLLECTION).document(id).get());
		return document.exists() ? Optional.of(fromDocument(document)) : Optional.empty();
	}

	@Override
	public List<RouteCalculation> findAll() {
		QuerySnapshot snapshot = operations.await(firestore.collection(COLLECTION).get());
		List<RouteCalculation> calculations = new ArrayList<>();
		for (DocumentSnapshot document : snapshot.getDocuments()) {
			calculations.add(fromDocument(document));
		}
		return List.copyOf(calculations);
	}

	@Override
	public void deleteById(String id) {
		operations.await(firestore.collection(COLLECTION).document(id).delete());
	}

	private Map<String, Object> toDocument(RouteCalculation calculation) {
		Map<String, Object> data = new HashMap<>();
		data.put("id", calculation.id());
		data.put("sourceCenterId", calculation.sourceCenterId());
		data.put("destinationCenterId", calculation.destinationCenterId());
		data.put("optimalPath", calculation.optimalPath());
		data.put("minimumCost", calculation.minimumCost().toPlainString());
		data.put("algorithmName", calculation.algorithmName());
		data.put("edgesTraversed", calculation.edgesTraversed());
		data.put("executionTimeNanos", calculation.executionTimeNanos());
		data.put("calculatedAt", Date.from(calculation.calculatedAt()));
		data.put("dpTable", calculation.dpTable().stream().map(this::toDpRow).toList());
		return data;
	}

	private Map<String, Object> toDpRow(DpRow row) {
		Map<String, Object> data = new HashMap<>();
		data.put("stage", row.stage());
		data.put("vertex", row.vertex());
		data.put("minimumRemainingCost",
				row.minimumRemainingCost() == null ? null : row.minimumRemainingCost().toPlainString());
		data.put("bestNextVertex", row.bestNextVertex());
		return data;
	}

	private RouteCalculation fromDocument(DocumentSnapshot document) {
		Map<String, Object> data = document.getData();
		if (data == null) {
			throw new FirestoreAccessException(
					"Route calculation document has no data: " + document.getId(),
					null);
		}

		return new RouteCalculation(
				document.getId(),
				stringValue(data, "sourceCenterId"),
				stringValue(data, "destinationCenterId"),
				stringListValue(data, "optimalPath"),
				new BigDecimal(stringValue(data, "minimumCost")),
				stringValue(data, "algorithmName"),
				numberValue(data, "edgesTraversed").intValue(),
				numberValue(data, "executionTimeNanos").longValue(),
				timestampValue(data, "calculatedAt"),
				dpTableValue(data, "dpTable"));
	}

	private List<DpRow> dpTableValue(Map<String, Object> data, String field) {
		Object value = data.get(field);
		if (!(value instanceof List<?> rows)) {
			throw new FirestoreAccessException("Route calculation field must be a list: " + field, null);
		}
		List<DpRow> result = new ArrayList<>();
		for (Object item : rows) {
			if (!(item instanceof Map<?, ?> row)) {
				throw new FirestoreAccessException("Route calculation DP row is invalid.", null);
			}
			Object remainingCost = row.get("minimumRemainingCost");
			BigDecimal cost = remainingCost == null ? null : new BigDecimal(remainingCost.toString());
			result.add(new DpRow(
					numberValue(row, "stage").intValue(),
					stringValue(row, "vertex"),
					cost,
					optionalStringValue(row, "bestNextVertex")));
		}
		return List.copyOf(result);
	}

	private List<String> stringListValue(Map<String, Object> data, String field) {
		Object value = data.get(field);
		if (!(value instanceof List<?> values)) {
			throw new FirestoreAccessException("Route calculation field must be a list: " + field, null);
		}
		List<String> result = new ArrayList<>();
		for (Object item : values) {
			if (!(item instanceof String stringValue)) {
				throw new FirestoreAccessException("Route calculation list contains a non-text value: " + field, null);
			}
			result.add(stringValue);
		}
		return List.copyOf(result);
	}

	private String stringValue(Map<?, ?> data, String field) {
		Object value = data.get(field);
		if (value instanceof String stringValue) {
			return stringValue;
		}
		throw new FirestoreAccessException("Route calculation field must be text: " + field, null);
	}

	private String optionalStringValue(Map<?, ?> data, String field) {
		Object value = data.get(field);
		if (value == null || value instanceof String) {
			return (String) value;
		}
		throw new FirestoreAccessException("Route calculation field must be text: " + field, null);
	}

	private Number numberValue(Map<?, ?> data, String field) {
		Object value = data.get(field);
		if (value instanceof Number number) {
			return number;
		}
		throw new FirestoreAccessException("Route calculation field must be numeric: " + field, null);
	}

	private Instant timestampValue(Map<String, Object> data, String field) {
		Object value = data.get(field);
		if (value instanceof Timestamp timestamp) {
			return timestamp.toDate().toInstant();
		}
		throw new FirestoreAccessException("Route calculation field must be a timestamp: " + field, null);
	}
}
