const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const cache = new Map<string, { value: unknown; expiresAt: number }>();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function html(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function getOwnerAccessToken() {
  const refreshToken = Deno.env.get("SPOTIFY_REFRESH_TOKEN");
  const clientId = Deno.env.get("SPOTIFY_CLIENT_ID");
  const clientSecret = Deno.env.get("SPOTIFY_CLIENT_SECRET");

  if (!refreshToken || !clientId || !clientSecret) {
    throw new Error("Spotify owner credentials are not configured.");
  }

  const cached = cache.get("owner_access_token");
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value as string;
  }

  const basic = btoa(`${clientId}:${clientSecret}`);
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    throw new Error(`Spotify token refresh failed: ${await response.text()}`);
  }

  const token = await response.json();
  cache.set("owner_access_token", {
    value: token.access_token,
    expiresAt: Date.now() + ((token.expires_in - 60) * 1000),
  });
  return token.access_token as string;
}

async function fetchTopItems(accessToken: string, type: "artists" | "tracks") {
  const response = await fetch(
    `https://api.spotify.com/v1/me/top/${type}?time_range=medium_term&limit=5`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) {
    throw new Error(`Spotify ${type} request failed: ${await response.text()}`);
  }
  const data = await response.json();
  return data.items;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const url = new URL(request.url);
  const path = url.pathname;

  if (path.endsWith("/authorize")) {
    const clientId = Deno.env.get("SPOTIFY_CLIENT_ID");
    const redirectUri = Deno.env.get("SPOTIFY_REDIRECT_URI");
    if (!clientId || !redirectUri) {
      return html("Missing SPOTIFY_CLIENT_ID or SPOTIFY_REDIRECT_URI.", 500);
    }

    const state = crypto.randomUUID();
    const params = new URLSearchParams({
      response_type: "code",
      client_id: clientId,
      scope: "user-top-read",
      redirect_uri: redirectUri,
      state,
    });

    return new Response(null, {
      status: 302,
      headers: {
        Location: `https://accounts.spotify.com/authorize?${params}`,
        "Set-Cookie": `spotify_setup_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`,
      },
    });
  }

  if (path.endsWith("/callback")) {
    const error = url.searchParams.get("error");
    if (error) return html(`Spotify authorization failed: ${error}`, 400);

    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const cookieState = request.headers.get("cookie")?.match(/spotify_setup_state=([^;]+)/)?.[1];
    if (!code || !state || state !== cookieState) {
      return html("Spotify authorization state could not be verified.", 400);
    }

    const clientId = Deno.env.get("SPOTIFY_CLIENT_ID");
    const clientSecret = Deno.env.get("SPOTIFY_CLIENT_SECRET");
    const redirectUri = Deno.env.get("SPOTIFY_REDIRECT_URI");
    if (!clientId || !clientSecret || !redirectUri) {
      return html("Missing Spotify server configuration.", 500);
    }

    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!response.ok) {
      return html(`Spotify token exchange failed: ${await response.text()}`, 400);
    }

    const token = await response.json();
    if (!token.refresh_token) {
      return html("Spotify did not return a refresh token.", 400);
    }

    return html(
      `<p>Spotify authorization succeeded.</p>
       <p>Set this refresh token as <code>SPOTIFY_REFRESH_TOKEN</code> with the Supabase CLI.</p>
       <pre>${token.refresh_token}</pre>
       <p>Then redeploy or the secret will be available to the function.</p>`,
    );
  }

  if (request.method !== "GET" || !path.endsWith("/spotify-top-items")) {
    return json({ error: "Not found" }, 404);
  }

  const cached = cache.get("owner_top_items");
  if (cached && cached.expiresAt > Date.now()) {
    return json(cached.value);
  }

  try {
    const accessToken = await getOwnerAccessToken();
    const [artists, tracks] = await Promise.all([
      fetchTopItems(accessToken, "artists"),
      fetchTopItems(accessToken, "tracks"),
    ]);
    const value = { artists, tracks };
    cache.set("owner_top_items", {
      value,
      expiresAt: Date.now() + (60 * 60 * 1000),
    });
    return json(value);
  } catch (error) {
    return json({ error: String(error) }, 503);
  }
});
