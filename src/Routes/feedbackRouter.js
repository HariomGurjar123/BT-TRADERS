import express from "express";
import {
  getAllFeedback,
  deleteFeedback,
  addReview,
} from "../Controller/feedbackController.js";
import { auth, authorizeRoles } from "../Middlewear/auth.js";

const router = express.Router();

router.post("/create", auth, addReview);

router.get("/getAll/:courseId", getAllFeedback);

// router.get("/user", auth, getUserFeedback);

router.delete("/delete/:id", auth, authorizeRoles("admin"), deleteFeedback);

export default router;
