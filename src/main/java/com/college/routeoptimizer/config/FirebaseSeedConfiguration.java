package com.college.routeoptimizer.config;

import com.college.routeoptimizer.repository.DistributionCenterRepository;
import com.college.routeoptimizer.repository.TransportationRouteRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirebaseSeedConfiguration {

	@Bean
	ApplicationRunner seedFirebaseSampleNetwork(
			DistributionCenterRepository centerRepository,
			TransportationRouteRepository routeRepository) {
		return (ApplicationArguments arguments) -> {
		};
	}
}
