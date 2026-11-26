package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.dto.TransportationRouteRequest;
import com.college.routeoptimizer.model.TransportationRoute;
import com.college.routeoptimizer.service.TransportationRouteService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/routes")
public class TransportationRouteController {

	private final TransportationRouteService service;

	public TransportationRouteController(TransportationRouteService service) {
		this.service = service;
	}

	@PostMapping
	public ResponseEntity<TransportationRoute> create(@Valid @RequestBody TransportationRouteRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
	}

	@GetMapping
	public List<TransportationRoute> findAll() {
		return service.findAll();
	}

	@GetMapping("/{id}")
	public TransportationRoute findById(@PathVariable String id) {
		return service.findById(id);
	}

	@PutMapping("/{id}")
	public TransportationRoute update(
			@PathVariable String id,
			@Valid @RequestBody TransportationRouteRequest request) {
		return service.update(id, request);
	}

	@PutMapping("/{id}/restore")
	public TransportationRoute restore(
			@PathVariable String id,
			@Valid @RequestBody TransportationRouteRequest request) {
		return service.restore(id, request);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@PathVariable String id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}
}
