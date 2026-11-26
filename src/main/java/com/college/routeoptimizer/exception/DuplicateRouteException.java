package com.college.routeoptimizer.exception;

public class DuplicateRouteException extends RuntimeException {

	public DuplicateRouteException(String sourceCenterId, String destinationCenterId) {
		super("A directed route already exists from " + sourceCenterId + " to " + destinationCenterId + ".");
	}
}
