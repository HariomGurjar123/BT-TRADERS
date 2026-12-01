import express from "express";
import passport from "passport";

import {
  signUpUser,
  verifyOtp,
  loginUser,
  forgotPassword,
  resetPassword,
  logoutUser,
  getAllUsers,
  getUser,
  markVideoAsWatched,
  getWatchedVideos,
  updateCourse,
  assignCourseToUser,
} from "../Controller/userController.js";
import { auth, authorizeRoles } from "../Middlewear/auth.js";

const router = express.Router();

router.post("/signup", signUpUser);
router.post("/login", loginUser);
router.post("/forgotPass", forgotPassword);
router.post("/resetPass", resetPassword);
router.post("/logoutPass", logoutUser);
router.get("/get-user/:id", getUser);
router.patch("/update-course/:id", updateCourse);
router.get("/getAll", getAllUsers);
router.post("/otpVerify", verifyOtp);
router.post("/mark-watched", markVideoAsWatched);
router.get("/user/:userId/course/:courseId", getWatchedVideos);
router.post(
  "/assign-course",
  auth,
  authorizeRoles("admin"),
  assignCourseToUser
);

export default router;



