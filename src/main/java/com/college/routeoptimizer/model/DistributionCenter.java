package com.college.routeoptimizer.model;

public record DistributionCenter(
		String id,
		String name,
		String city,
		String type,
		double latitude,
		double longitude,
		int stage,
		int capacity,
		String status,
		String description) {
}
