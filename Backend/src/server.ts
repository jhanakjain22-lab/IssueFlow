import "dotenv/config";
import app from "./app";

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`IssueFlow server running on port ${PORT}`);
  console.log("Auth routes mounted at /api/auth");
  console.log("Project routes mounted at /api/projects");
});
