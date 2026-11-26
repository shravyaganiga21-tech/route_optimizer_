package com.college.routeoptimizer.config;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@ConditionalOnProperty(name = "firebase.enabled", havingValue = "true")
public class FirebaseAuthInterceptor implements HandlerInterceptor {

	public static final String ROLE_ATTRIBUTE = "routeoptimizer.role";
	public static final String EMAIL_ATTRIBUTE = "routeoptimizer.email";
	private static final String ADMIN_ROLE = "admin";
	private final FirebaseAuth firebaseAuth;
	private final Set<String> adminEmails;
	private final boolean authenticationRequired;

	public FirebaseAuthInterceptor(
			FirebaseAuth firebaseAuth,
			@Value("${firebase.admin-emails:}") String configuredAdminEmails,
			@Value("${firebase.auth-required:false}") boolean authenticationRequired) {
		this.firebaseAuth = firebaseAuth;
		this.adminEmails = Arrays.stream(configuredAdminEmails.split(","))
				.map(String::trim)
				.filter(email -> !email.isEmpty())
				.map(email -> email.toLowerCase(Locale.ROOT))
				.collect(Collectors.toUnmodifiableSet());
		this.authenticationRequired = authenticationRequired;
	}

	@Override
	public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
			throws IOException {
		boolean adminOperation = requiresAdmin(request);
		String authorization = request.getHeader("Authorization");
		if (authorization == null || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
			if (adminOperation || authenticationRequired) return unauthorized(response);
			request.setAttribute(ROLE_ATTRIBUTE, "guest");
			return true;
		}

		String token = authorization.substring(7).trim();
		if (token.isEmpty()) {
			return unauthorized(response);
		}

		try {
			FirebaseToken verifiedToken = firebaseAuth.verifyIdToken(token);
			Object emailClaim = verifiedToken.getClaims().get("email");
			String email = emailClaim instanceof String value ? value.trim() : "";
			boolean isAdmin = !email.isEmpty() && adminEmails.contains(email.toLowerCase(Locale.ROOT));
			request.setAttribute(ROLE_ATTRIBUTE, isAdmin ? ADMIN_ROLE : "viewer");
			if (!email.isEmpty()) request.setAttribute(EMAIL_ATTRIBUTE, email);
			if (adminOperation && !isAdmin) return forbidden(response);
			return true;
		} catch (FirebaseAuthException exception) {
			return unauthorized(response);
		}
	}

	private boolean requiresAdmin(HttpServletRequest request) {
		String method = request.getMethod();
		String path = request.getRequestURI();
		boolean mutation = "POST".equalsIgnoreCase(method)
				|| "PUT".equalsIgnoreCase(method)
				|| "PATCH".equalsIgnoreCase(method)
				|| "DELETE".equalsIgnoreCase(method);
		if (!mutation) return false;
		if ("/api/optimizer/calculate".equals(path)) return false;
		return path.startsWith("/api/centers")
				|| path.startsWith("/api/routes")
				|| path.startsWith("/api/history")
				|| "/api/optimizer/calculate-from-network".equals(path);
	}

	private boolean unauthorized(HttpServletResponse response) throws IOException {
		response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
		response.setContentType("application/json");
		response.getWriter().write("{\"error\":\"A valid Firebase ID token is required.\"}");
		return false;
	}

	private boolean forbidden(HttpServletResponse response) throws IOException {
		response.setStatus(HttpServletResponse.SC_FORBIDDEN);
		response.setContentType("application/json");
		response.getWriter().write("{\"error\":\"Administrator access is required for this operation.\"}");
		return false;
	}
}
