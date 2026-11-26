package com.college.routeoptimizer.controller;

import com.college.routeoptimizer.config.FirebaseAuthInterceptor;
import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	@Value("${firebase.enabled:false}")
	private boolean firebaseEnabled;

	@GetMapping("/me")
	public Map<String, String> currentUser(HttpServletRequest request) {
		Map<String, String> profile = new LinkedHashMap<>();
		profile.put("authEnabled", Boolean.toString(firebaseEnabled));
		profile.put("role", (String) request.getAttribute(FirebaseAuthInterceptor.ROLE_ATTRIBUTE) == null
				? (firebaseEnabled ? "guest" : "admin")
				: (String) request.getAttribute(FirebaseAuthInterceptor.ROLE_ATTRIBUTE));
		Object email = request.getAttribute(FirebaseAuthInterceptor.EMAIL_ATTRIBUTE);
		if (email instanceof String emailAddress) profile.put("email", emailAddress);
		return profile;
	}
}
