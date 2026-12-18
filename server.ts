import express from "express";
import { createServer } from "node:http";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { fetchCommonsNews } from "./lib/commonsFeed";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = createServer(app);
  const PORT = Number(process.env.PORT || 3000);

  // Security headers (mirrors vercel.json for local / self-hosted parity).
  // Dev needs 'unsafe-inline' (react-refresh preamble) and ws: (HMR); prod CSP stays strict.
  const isDev = process.env.NODE_ENV !== "production";
  app.use((_req, res, next) => {
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "img-src 'self' data: https:",
        "font-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
        `script-src 'self' https://static.cloudflareinsights.com${isDev ? " 'unsafe-inline'" : ""}`,
        `connect-src 'self' https://cloudflareinsights.com${isDev ? " ws:" : ""}`,
        "manifest-src 'self'",
        "worker-src 'self'",
        ...(isDev ? [] : ["upgrade-insecure-requests"]),
      ].join("; ")
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), browsing-topics=()"
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    next();
  });

  // API: same-origin proxy for The Commons public JSON Feed.
  app.get("/api/news", async (_req, res) => {
    try {
      const news = await fetchCommonsNews();
      res.json(news);
    } catch (error) {
      console.error("News proxy error:", error);
      res.status(502).json({ error: "Failed to fetch The Commons feed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server } },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    // `extensions: ['html']` serves /discord-timestamp-generator from the built
    // .html file (clean URL), matching how Vercel serves it in production.
    app.use(express.static(path.join(__dirname, "dist"), { extensions: ["html"] }));
    // SPA fallback — middleware form (no wildcard pattern) is express 5 /
    // path-to-regexp 8 safe; `app.get("*")` throws "Missing parameter name".
    app.use((_req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
