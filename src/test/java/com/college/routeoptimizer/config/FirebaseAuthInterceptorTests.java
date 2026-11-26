package com.college.routeoptimizer.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class FirebaseAuthInterceptorTests {

	@Test
	void allowsGuestReadsWhenAuthenticationIsOptional() throws Exception {
		FirebaseAuthInterceptor interceptor = interceptor(mock(FirebaseAuth.class), "", false);
		MockHttpServletRequest request = new MockHttpServletRequest();

		boolean allowed = interceptor.preHandle(request, new MockHttpServletResponse(), null);

		assertTrue(allowed);
		assertEquals("guest", request.getAttribute(FirebaseAuthInterceptor.ROLE_ATTRIBUTE));
	}

	@Test
	void requiresBearerTokenForMutations() throws Exception {
		FirebaseAuthInterceptor interceptor = interceptor(mock(FirebaseAuth.class), "admin@example.com", false);
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/routes");
		MockHttpServletResponse response = new MockHttpServletResponse();

		boolean allowed = interceptor.preHandle(request, response, null);

		assertFalse(allowed);
		assertEquals(401, response.getStatus());
	}

	@Test
	void allowsAllowlistedAdministratorToMutateNetwork() throws Exception {
		FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
		FirebaseToken administrator = token("ADMIN@example.com");
		when(firebaseAuth.verifyIdToken("admin-token")).thenReturn(administrator);
		FirebaseAuthInterceptor interceptor = interceptor(firebaseAuth, "admin@example.com", false);
		MockHttpServletRequest request = authorizedPost("admin-token");

		boolean allowed = interceptor.preHandle(request, new MockHttpServletResponse(), null);

		assertTrue(allowed);
		assertEquals("admin", request.getAttribute(FirebaseAuthInterceptor.ROLE_ATTRIBUTE));
	}

	@Test
	void allowsNonAdministratorToReadAsViewer() throws Exception {
		FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
		FirebaseToken viewer = token("viewer@example.com");
		when(firebaseAuth.verifyIdToken("viewer-token")).thenReturn(viewer);
		FirebaseAuthInterceptor interceptor = interceptor(firebaseAuth, "admin@example.com", false);
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/routes");
		request.addHeader("Authorization", "Bearer viewer-token");

		boolean allowed = interceptor.preHandle(request, new MockHttpServletResponse(), null);

		assertTrue(allowed);
		assertEquals("viewer", request.getAttribute(FirebaseAuthInterceptor.ROLE_ATTRIBUTE));
	}

	@Test
	void rejectsViewerMutation() throws Exception {
		FirebaseAuth firebaseAuth = mock(FirebaseAuth.class);
		FirebaseToken viewer = token("viewer@example.com");
		when(firebaseAuth.verifyIdToken("viewer-token")).thenReturn(viewer);
		FirebaseAuthInterceptor interceptor = interceptor(firebaseAuth, "admin@example.com", false);
		MockHttpServletResponse response = new MockHttpServletResponse();

		boolean allowed = interceptor.preHandle(authorizedPost("viewer-token"), response, null);

		assertFalse(allowed);
		assertEquals(403, response.getStatus());
	}

	private FirebaseAuthInterceptor interceptor(FirebaseAuth firebaseAuth, String admins, boolean authRequired) {
		return new FirebaseAuthInterceptor(firebaseAuth, admins, authRequired);
	}

	private MockHttpServletRequest authorizedPost(String token) {
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/routes");
		request.addHeader("Authorization", "Bearer " + token);
		return request;
	}

	private FirebaseToken token(String email) {
		FirebaseToken token = mock(FirebaseToken.class);
		when(token.getClaims()).thenReturn(Map.of("email", email));
		return token;
	}
}
