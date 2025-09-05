// index.js
// Spotify OAuth 2.0 backend (ESM style)

import express from "express";
import dotenv from "dotenv";
import axios from "axios";

dotenv.config(); // load variables from .env

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = "127.0.0.1"; // Explicit host for Spotify redirect URI match

// Read Spotify credentials from .env
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI;

// In-memory storage for refresh token (demo purposes)
let REFRESH_TOKEN = null;

// -----------------------------------
// 1) Root route
app.get("/", (req, res) => {
  res.send(`
    <h3>Spotify Backend Running</h3>
    <ul>
      <li>Visit <a href="/login">/login</a> to authorize the app on Spotify</li>
      <li>After login, call <a href="/spotify/me">/spotify/me</a> to get your profile JSON</li>
    </ul>
  `);
});

// -----------------------------------
// 2) /login -> redirect user to Spotify login page
app.get("/login", (req, res) => {
  const scope = "user-read-private user-read-email"; // scopes you need
  const authUrl = `https://accounts.spotify.com/authorize?` +
    `client_id=${CLIENT_ID}` +
    `&response_type=code` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&scope=${encodeURIComponent(scope)}` +
    `&show_dialog=true`;

  res.redirect(authUrl); // sends browser to Spotify login/consent page
});

// -----------------------------------
// 3) /callback -> Spotify redirects here with ?code=...
app.get("/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("Missing code in callback URL");

  try {
    // Exchange code for access token + refresh token
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
    });

    const tokenResponse = await axios.post(
      "https://accounts.spotify.com/api/token",
      body.toString(),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")
        }
      }
    );

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    // Save refresh token for later use
    REFRESH_TOKEN = refresh_token;

    res.send(`
      <h4>Authorization successful!</h4>
      <p>Access token expires in ${expires_in} seconds</p>
      <p>Now visit <a href="/spotify/me">/spotify/me</a> to see your profile JSON</p>
    `);

  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).json({ error: "Failed to exchange code for token", details: err.response?.data || err.message });
  }
});

// -----------------------------------
// 4) Helper: Get fresh access token using refresh token
async function getAccessToken() {
  if (!REFRESH_TOKEN) throw new Error("No refresh token available. Please login first.");

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: REFRESH_TOKEN,
  });

  const tokenRes = await axios.post(
    "https://accounts.spotify.com/api/token",
    body.toString(),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64")
      }
    }
  );

  return tokenRes.data.access_token;
}

// -----------------------------------
// 5) /spotify/me -> Fetch user profile JSON
app.get("/spotify/me", async (req, res) => {
  try {
    const accessToken = await getAccessToken();
    const profileRes = await axios.get("https://api.spotify.com/v1/me", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    res.json(profileRes.data);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(err.response?.status || 500).json({ error: err.response?.data || err.message });
  }
});

// -----------------------------------
// 6) Start server (bind explicitly to 127.0.0.1)
app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`Visit http://${HOST}:${PORT}/login to authorize Spotify`);
});
