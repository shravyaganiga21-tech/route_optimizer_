package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.dto.DistributionCenterRequest;
import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.service.DistributionCenterService;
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
@RequestMapping("/api/centers")
public class DistributionCenterController {

	private final DistributionCenterService service;

	public DistributionCenterController(DistributionCenterService service) {
		this.service = service;
	}

	@PostMapping
	public ResponseEntity<DistributionCenter> create(@Valid @RequestBody DistributionCenterRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
	}

	@GetMapping
	public List<DistributionCenter> findAll() {
		return service.findAll();
	}

	@GetMapping("/{id}")
	public DistributionCenter findById(@PathVariable String id) {
		return service.findById(id);
	}

	@PutMapping("/{id}")
	public DistributionCenter update(
			@PathVariable String id,
			@Valid @RequestBody DistributionCenterRequest request) {
		return service.update(id, request);
	}

	@PutMapping("/{id}/restore")
	public DistributionCenter restore(
			@PathVariable String id,
			@Valid @RequestBody DistributionCenterRequest request) {
		return service.restore(id, request);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@PathVariable String id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}
}
