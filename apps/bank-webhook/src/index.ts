import express from "express";

const app = express();
const port = process.env.PORT ?? 4000;

app.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});