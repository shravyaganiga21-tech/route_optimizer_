package com.college.routeoptimizer.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.college.routeoptimizer.algorithm.MultistageGraphShortestPath;
import com.college.routeoptimizer.exception.ApiExceptionHandler;
import com.college.routeoptimizer.service.RouteOptimizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class RouteOptimizationControllerTests {

	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		RouteOptimizationService service = new RouteOptimizationService(new MultistageGraphShortestPath());
		mockMvc = MockMvcBuilders.standaloneSetup(new RouteOptimizationController(service))
				.setControllerAdvice(new ApiExceptionHandler())
				.build();
	}

	@Test
	void returnsTheCalculatedRouteAndDpTable() throws Exception {
		mockMvc.perform(post("/api/optimizer/calculate")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "stages": [["A"], ["B", "C"], ["D"], ["E"]],
								  "source": "A",
								  "destination": "E",
								  "edges": [
								    {"from": "A", "to": "B", "cost": 400},
								    {"from": "A", "to": "C", "cost": 200},
								    {"from": "B", "to": "D", "cost": 500},
								    {"from": "C", "to": "D", "cost": 300},
								    {"from": "C", "to": "E", "cost": 800},
								    {"from": "D", "to": "E", "cost": 200}
								  ]
								}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.minimumCost").value(700))
				.andExpect(jsonPath("$.route[0]").value("A"))
				.andExpect(jsonPath("$.route[1]").value("C"))
				.andExpect(jsonPath("$.route[2]").value("D"))
				.andExpect(jsonPath("$.route[3]").value("E"))
				.andExpect(jsonPath("$.edgesTraversed").value(3))
				.andExpect(jsonPath("$.dpTable.length()").value(5));
	}

	@Test
	void returnsBadRequestForAnUnreachableDestination() throws Exception {
		mockMvc.perform(post("/api/optimizer/calculate")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "stages": [["A"], ["B"]],
								  "source": "A",
								  "destination": "B",
								  "edges": []
								}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("No route connects the selected source and destination."));
	}
}
