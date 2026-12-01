import express from "express";
import {
  createCourse,
  getCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getVideoId
} from "../Controller/courseController.js";
import { authorizeRoles, auth } from "../Middlewear/auth.js";
import upload from "../Middlewear/multer.js";

const router = express.Router();

router.post(
  "/create",
  upload.fields([
    { name: "introVideo", maxCount: 1 },
    { name: "introThumbnail", maxCount: 1 },
    { name: "pdfUrl"},
    { name: "thumbnails"}
  ]),
  createCourse
);


router.get("/getAll", getCourses);
router.get("/getById/:id", getCourseById);
router.patch(
  "/update/:courseId",
   upload.fields([
    { name: "introVideo", maxCount: 1 },
    { name: "introThumbnail", maxCount: 1 },
    { name: "pdfUrl"},
    { name: "thumbnails"}
  ]),
  updateCourse
);
router.delete("/delete/:courseId", auth, authorizeRoles("admin"), deleteCourse);
router.get("/get-videoId/:videoId", getVideoId)

export default router;
