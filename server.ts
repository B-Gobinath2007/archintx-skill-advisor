import { app } from "./api";
app.listen(
  Number(process.env.PORT || 4010),
  process.env.PORT ? "0.0.0.0" : "127.0.0.1",
);
