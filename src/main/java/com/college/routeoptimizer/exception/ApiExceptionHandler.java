package com.college.routeoptimizer.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

	@ExceptionHandler(IllegalArgumentException.class)
	public ResponseEntity<Map<String, String>> handleInvalidInput(IllegalArgumentException exception) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	public ResponseEntity<Map<String, String>> handleNotFound(ResourceNotFoundException exception) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND)
				.body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(DuplicateRouteException.class)
	public ResponseEntity<Map<String, String>> handleDuplicateRoute(DuplicateRouteException exception) {
		return ResponseEntity.status(HttpStatus.CONFLICT)
				.body(Map.of("error", exception.getMessage()));
	}

	@ExceptionHandler(FirestoreAccessException.class)
	public ResponseEntity<Map<String, String>> handleFirestoreFailure(FirestoreAccessException exception) {
		return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(Map.of("error", "Firestore is currently unavailable."));
	}
}
