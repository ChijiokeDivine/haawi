import * as dotenv from "dotenv";

// Local overrides win over the committed-target defaults in .env.
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
