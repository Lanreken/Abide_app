import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { requireUser } from "../middleware/auth.js";
import { aiMlClient } from "../services/ai-ml-client.js";

export const affirmationsRouter = Router();

affirmationsRouter.get("/daily", requireUser, async (req, res, next) => {
  try {
    const user = await getDatabase().collection("users").findOne({ _id: req.user._id });
    const result = await aiMlClient.generateAffirmations({
      userId: String(req.user._id),
      preference: user?.affirmation_preference || "both",
      profile: user?.preferences || {}
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

affirmationsRouter.put("/preference", requireUser, async (req, res, next) => {
  const preference = req.query.preference;
  if (!["both", "spiritual", "general"].includes(preference)) {
    return res.status(400).json({ detail: "Invalid preference. Must be: both, spiritual, or general" });
  }
  try {
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
      $set: { affirmation_preference: preference, updated_at: new Date() }
    });
    return res.json({
      affirmation_preference: preference,
      message: "Preference updated successfully"
    });
  } catch (error) {
    return next(error);
  }
});
