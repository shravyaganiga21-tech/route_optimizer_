package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.model.DistributionCenter;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QuerySnapshot;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Repository;

@Repository
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirestoreDistributionCenterRepository implements DistributionCenterRepository {

	private static final String COLLECTION = "distribution_centers";

	private final Firestore firestore;
	private final FirestoreOperations operations;

	public FirestoreDistributionCenterRepository(Firestore firestore, FirestoreOperations operations) {
		this.firestore = firestore;
		this.operations = operations;
	}

	@Override
	public void create(DistributionCenter center) {
		operations.await(firestore.collection(COLLECTION).document(center.id()).create(toDocument(center)));
	}

	@Override
	public void update(DistributionCenter center) {
		operations.await(firestore.collection(COLLECTION).document(center.id()).update(toDocument(center)));
	}

	@Override
	public Optional<DistributionCenter> findById(String id) {
		DocumentSnapshot document = operations.await(firestore.collection(COLLECTION).document(id).get());
		return document.exists() ? Optional.of(fromDocument(document)) : Optional.empty();
	}

	@Override
	public List<DistributionCenter> findAll() {
		QuerySnapshot snapshot = operations.await(firestore.collection(COLLECTION).get());
		List<DistributionCenter> centers = new ArrayList<>();
		for (DocumentSnapshot document : snapshot.getDocuments()) {
			centers.add(fromDocument(document));
		}
		return List.copyOf(centers);
	}

	@Override
	public void deleteById(String id) {
		operations.await(firestore.collection(COLLECTION).document(id).delete());
	}

	private Map<String, Object> toDocument(DistributionCenter center) {
		Map<String, Object> data = new HashMap<>();
		data.put("id", center.id());
		data.put("name", center.name());
		data.put("city", center.city());
		data.put("type", center.type());
		data.put("latitude", center.latitude());
		data.put("longitude", center.longitude());
		data.put("stage", center.stage());
		data.put("capacity", center.capacity());
		data.put("status", center.status());
		data.put("description", center.description());
		return data;
	}

	private DistributionCenter fromDocument(DocumentSnapshot document) {
		Map<String, Object> data = document.getData();
		if (data == null) {
			throw new IllegalStateException("Distribution center document has no data: " + document.getId());
		}

		return new DistributionCenter(
				document.getId(),
				stringValue(data, "name", false),
				stringValue(data, "city", false),
				stringValue(data, "type", false),
				numberValue(data, "latitude").doubleValue(),
				numberValue(data, "longitude").doubleValue(),
				numberValue(data, "stage").intValue(),
				numberValue(data, "capacity").intValue(),
				stringValue(data, "status", false),
				stringValue(data, "description", true));
	}

	private String stringValue(Map<String, Object> data, String field, boolean optional) {
		Object value = data.get(field);
		if (value instanceof String || (value == null && optional)) {
			return (String) value;
		}
		throw new IllegalStateException("Distribution center field must be text: " + field);
	}

	private Number numberValue(Map<String, Object> data, String field) {
		Object value = data.get(field);
		if (value instanceof Number number) {
			return number;
		}
		throw new IllegalStateException("Distribution center field must be numeric: " + field);
	}

}
