
import "dotenv/config";
import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth";
import projectRoutes from "./routes/projects";
import issueRoutes from "./routes/issues";
import notificationRoutes from "./routes/notifications";

const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ message: "IssueFlow API is running." });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/issues", issueRoutes);
app.use("/api/notifications", notificationRoutes);

// Keep 404 handler LAST
app.use((_req, res) => {
  res.status(404).json({ message: "Endpoint not found" });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err as { type?: string }).type === "entity.too.large"
    ) {
      return res.status(413).json({ message: "Request payload is too large." });
    }

    if (
      err instanceof SyntaxError &&
      "status" in err &&
      (err as { status?: number }).status === 400
    ) {
      return res.status(400).json({ message: "Invalid JSON payload." });
    }

    console.error("Unhandled server error:", err);
    return res.status(500).json({ message: "Internal server error." });
  },
);

export default app;
