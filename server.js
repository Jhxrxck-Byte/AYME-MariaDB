/* eslint-disable @typescript-eslint/no-require-imports */
// Punto de entrada para cPanel Node.js Application Manager / Phusion Passenger.
const { createServer } = require("node:http");
const { parse } = require("node:url");
const next = require("next");

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const rawPort = process.env.PORT;
const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : 3000;
const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = createServer((req, res) => {
      const parsedUrl = parse(req.url || "/", true);
      handle(req, res, parsedUrl).catch((err) => {
        console.error("Error procesando solicitud en AYME:", err instanceof Error ? err.message : "unknown");
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end("Error interno del servidor");
        }
      });
    });

    server.listen(port, hostname, () => {
      console.log(`AYME Broaster escuchando en http://${hostname}:${port} (${dev ? "dev" : "production"})`);
    });
  })
  .catch((error) => {
    console.error("No se pudo iniciar la aplicación Next.js:", error instanceof Error ? error.message : "unknown");
    process.exit(1);
  });
