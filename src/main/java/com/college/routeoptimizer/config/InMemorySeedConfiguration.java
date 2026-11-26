package com.college.routeoptimizer.config;

import com.college.routeoptimizer.model.DistributionCenter;
import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "false", matchIfMissing = true)
public class InMemorySeedConfiguration {

	@Bean
	ApplicationRunner seedInMemorySampleNetwork(
			DistributionCenterRepository centerRepository,
			TransportationRouteRepository routeRepository) {
		return (ApplicationArguments arguments) -> {
			if (!centerRepository.findAll().isEmpty()) {
				return;
			}
			centerRepository.create(new DistributionCenter(
					"5049df5d-38d6-42f6-8cce-0597f120a97d",
					"Hub A - Mumbai", "Mumbai", "Main Warehouse",
					19.0760, 72.8777, 1, 1000, "Active", "Starting hub"));
			centerRepository.create(new DistributionCenter(
					"448c3b98-877e-4add-8104-06c45723ea8a",
					"Center B - Pune", "Pune", "Local Warehouse",
					18.5204, 73.8567, 2, 1000, "Active", "Stage 2 alternative"));
			centerRepository.create(new DistributionCenter(
					"a9b28cbc-22c2-4850-9940-9cfec75337b2",
					"Center C - Surat", "Surat", "Local Warehouse",
					21.1702, 72.8311, 2, 1000, "Active", "Stage 2 alternative"));
			centerRepository.create(new DistributionCenter(
					"5dee0e59-b544-4114-bd33-303d63873c09",
					"Center D - Ahmedabad", "Ahmedabad", "Regional Distribution Center",
					23.0225, 72.5714, 3, 1000, "Active", "Stage 3 transfer center"));
			centerRepository.create(new DistributionCenter(
					"a3cad06b-be3e-4394-8b05-85b8d199bb6b",
					"Destination E - Jaipur", "Jaipur", "Destination Center",
					26.9124, 75.7873, 4, 1000, "Active", "Final destination"));
		};
	}
}
