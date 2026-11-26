package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.model.RouteCalculation;
import com.college.routeoptimizer.service.RouteHistoryService;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/history")
public class RouteHistoryController {

	private final RouteHistoryService service;

	public RouteHistoryController(RouteHistoryService service) {
		this.service = service;
	}

	@GetMapping
	public List<RouteCalculation> findAll() {
		return service.findAll();
	}

	@GetMapping("/{id}")
	public RouteCalculation findById(@PathVariable String id) {
		return service.findById(id);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@PathVariable String id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}
}
