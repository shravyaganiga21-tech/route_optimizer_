package com.college.routeoptimizer.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.cloud.FirestoreClient;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirebaseConfiguration {

	@Bean(destroyMethod = "delete")
	FirebaseApp firebaseApp(
			@Value("${firebase.credentials-file:}") String credentialsFile,
			@Value("${firebase.project-id}") String projectId) throws IOException {
		GoogleCredentials credentials;
		if (credentialsFile.isBlank()) {
			credentials = GoogleCredentials.getApplicationDefault();
		} else {
			try (InputStream input = Files.newInputStream(Path.of(credentialsFile))) {
				credentials = GoogleCredentials.fromStream(input);
			}
		}

		FirebaseOptions options = FirebaseOptions.builder()
				.setCredentials(credentials)
				.setProjectId(projectId)
				.build();
		return FirebaseApp.initializeApp(options);
	}

	@Bean(destroyMethod = "close")
	Firestore firestore(FirebaseApp firebaseApp) {
		return FirestoreClient.getFirestore(firebaseApp);
	}

	@Bean
	FirebaseAuth firebaseAuth(FirebaseApp firebaseApp) {
		return FirebaseAuth.getInstance(firebaseApp);
	}
}
