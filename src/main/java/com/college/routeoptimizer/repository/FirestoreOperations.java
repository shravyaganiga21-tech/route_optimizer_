package com.college.routeoptimizer.repository;

import com.college.routeoptimizer.exception.DuplicateRouteException;
import com.college.routeoptimizer.exception.FirestoreAccessException;
import com.college.routeoptimizer.exception.ResourceNotFoundException;
import com.google.api.core.ApiFuture;
import java.util.concurrent.ExecutionException;
import org.springframework.stereotype.Component;

@Component
public class FirestoreOperations {

	public <T> T await(ApiFuture<T> operation) {
		try {
			return operation.get();
		} catch (InterruptedException exception) {
			Thread.currentThread().interrupt();
			throw new FirestoreAccessException("Firestore operation was interrupted.", exception);
		} catch (ExecutionException exception) {
			if (exception.getCause() instanceof DuplicateRouteException duplicateRouteException) {
				throw duplicateRouteException;
			}
			if (exception.getCause() instanceof ResourceNotFoundException notFoundException) {
				throw notFoundException;
			}
			throw new FirestoreAccessException("Firestore operation failed.", exception.getCause());
		}
	}
}
