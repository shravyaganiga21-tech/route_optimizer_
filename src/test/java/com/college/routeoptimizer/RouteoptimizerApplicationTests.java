package com.college.routeoptimizer;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import com.google.cloud.firestore.Firestore;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class RouteoptimizerApplicationTests {

	@Autowired
	private ObjectProvider<Firestore> firestoreProvider;

	@Test
	void contextLoads() {
	}

	@Test
	@EnabledIfEnvironmentVariable(named = "FIREBASE_ENABLED", matches = "true")
	void firestoreCanListCollectionNames() {
		Firestore firestore = firestoreProvider.getObject();

		assertDoesNotThrow(() -> firestore.listCollections().iterator().hasNext());
	}

}
