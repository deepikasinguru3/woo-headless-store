<?php
/**
 * Plugin Name: Headless Store Bridge
 * Description: Connects WooCommerce to the Next.js storefront: customer login check, frontend redirects, local webhook delivery.
 * Version: 1.0.0
 *
 * Drop this file in wp-content/mu-plugins/ (must-use plugins load automatically).
 *
 * Configuration (wp-config.php or environment variables):
 *   HEADLESS_SECRET          Shared secret, same value as HEADLESS_SECRET in the Next.js .env.local
 *   HEADLESS_FRONTEND_URL    Public URL of the Next.js storefront, e.g. https://www.yourstore.com
 *   HEADLESS_ALLOW_LOCAL_WEBHOOKS  true in local development so webhooks can reach http://host.docker.internal
 */

defined( 'ABSPATH' ) || exit;

function headless_store_setting( $name, $default = '' ) {
	if ( defined( $name ) ) {
		return constant( $name );
	}
	$env = getenv( $name );
	return false === $env ? $default : $env;
}

/* -------------------------------------------------------------------------
 * 1. Customer login check for the storefront
 *
 * POST /wp-json/headless/v1/login  { "login": "...", "password": "..." }
 * Header: X-Headless-Secret: <HEADLESS_SECRET>
 *
 * Only the Next.js server knows the secret, so this endpoint is not usable
 * from browsers. Failed attempts are rate limited per login name.
 * ---------------------------------------------------------------------- */
add_action( 'rest_api_init', function () {
	register_rest_route( 'headless/v1', '/login', array(
		'methods'             => 'POST',
		'permission_callback' => 'headless_store_check_secret',
		'callback'            => 'headless_store_login',
		'args'                => array(
			'login'    => array( 'required' => true, 'type' => 'string' ),
			'password' => array( 'required' => true, 'type' => 'string' ),
		),
	) );
} );

function headless_store_check_secret( WP_REST_Request $request ) {
	$secret = (string) headless_store_setting( 'HEADLESS_SECRET' );
	$given  = (string) $request->get_header( 'x-headless-secret' );
	if ( '' === $secret || ! hash_equals( $secret, $given ) ) {
		return new WP_Error( 'forbidden', 'Invalid headless secret.', array( 'status' => 403 ) );
	}
	return true;
}

function headless_store_login( WP_REST_Request $request ) {
	$login       = sanitize_text_field( $request->get_param( 'login' ) );
	$attempt_key = 'headless_login_' . md5( strtolower( $login ) );
	$attempts    = (int) get_transient( $attempt_key );

	if ( $attempts >= 10 ) {
		return new WP_Error( 'too_many_attempts', 'Too many failed attempts. Try again in 15 minutes.', array( 'status' => 429 ) );
	}

	// wp_authenticate accepts a username or an email address.
	$user = wp_authenticate( $login, $request->get_param( 'password' ) );

	if ( is_wp_error( $user ) ) {
		set_transient( $attempt_key, $attempts + 1, 15 * MINUTE_IN_SECONDS );
		return new WP_Error( 'invalid_credentials', 'Incorrect login or password.', array( 'status' => 401 ) );
	}

	delete_transient( $attempt_key );

	return rest_ensure_response( array(
		'id'         => $user->ID,
		'email'      => $user->user_email,
		'first_name' => $user->first_name,
		'last_name'  => $user->last_name,
		'roles'      => $user->roles,
	) );
}

/* -------------------------------------------------------------------------
 * 2. Send shoppers to the Next.js storefront
 *
 * WordPress keeps serving /wp-admin, /wp-login.php, /wp-json and media.
 * Any other front-end page view is redirected to the matching storefront URL.
 * ---------------------------------------------------------------------- */
add_action( 'template_redirect', function () {
	$frontend = rtrim( (string) headless_store_setting( 'HEADLESS_FRONTEND_URL' ), '/' );
	if ( '' === $frontend || is_admin() || wp_doing_ajax() || wp_doing_cron() || is_preview() ) {
		return;
	}
	if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
		return;
	}

	$path = '/';
	if ( function_exists( 'is_product' ) && is_product() ) {
		$path = '/product/' . get_post_field( 'post_name', get_queried_object_id() );
	} elseif ( function_exists( 'is_product_category' ) && is_product_category() ) {
		$path = '/category/' . get_queried_object()->slug;
	} elseif ( function_exists( 'is_shop' ) && is_shop() ) {
		$path = '/shop';
	} elseif ( function_exists( 'is_cart' ) && is_cart() ) {
		$path = '/cart';
	} elseif ( function_exists( 'is_checkout' ) && is_checkout() ) {
		$path = '/checkout';
	} elseif ( function_exists( 'is_account_page' ) && is_account_page() ) {
		$path = '/account';
	}

	wp_redirect( $frontend . $path, 302 );
	exit;
} );

// "View product" links in wp-admin and emails point at the storefront.
add_filter( 'post_type_link', function ( $link, $post ) {
	$frontend = rtrim( (string) headless_store_setting( 'HEADLESS_FRONTEND_URL' ), '/' );
	if ( '' !== $frontend && 'product' === $post->post_type && 'publish' === $post->post_status ) {
		return $frontend . '/product/' . $post->post_name;
	}
	return $link;
}, 10, 2 );

/* -------------------------------------------------------------------------
 * 3. Local development: let webhooks reach the storefront on the host machine
 *
 * WooCommerce delivers webhooks with wp_safe_remote_post(), which refuses
 * private addresses such as host.docker.internal. Only enabled when
 * HEADLESS_ALLOW_LOCAL_WEBHOOKS is set. Never enable this in production.
 * ---------------------------------------------------------------------- */
if ( filter_var( headless_store_setting( 'HEADLESS_ALLOW_LOCAL_WEBHOOKS', false ), FILTER_VALIDATE_BOOLEAN ) ) {
	add_filter( 'http_request_host_is_external', function ( $external, $host ) {
		return in_array( $host, array( 'host.docker.internal', 'localhost', 'storefront' ), true ) ? true : $external;
	}, 10, 2 );
	add_filter( 'http_request_args', function ( $args, $url ) {
		if ( false !== strpos( $url, 'host.docker.internal' ) ) {
			$args['reject_unsafe_urls'] = false;
		}
		return $args;
	}, 10, 2 );
}
