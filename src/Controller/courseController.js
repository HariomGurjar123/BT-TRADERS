import Course from "../Model/courseModel.js";
import { ApiError } from "../Utils/apiError.js";
import { ApiResponse } from "../Utils/apiResponse.js";
import uploadOnCloudinary from "../Utils/cloudinary.js";
import asynchandler from "../Utils/asyncHandler.js";
import Category from "../Model/categoryModel.js";
import User from "../Model/userModel.js";
import axios from "axios";
import {v2 as cloudinary} from "cloudinary"


// ============== Create a new course ===============

const createCourse = asynchandler(async (req, res) => {
  try {
    const { actualPrice,courseDescription,courseTitle, discountPrice, duration, language, category, chaptersData } = req.body;

    if (!actualPrice || !courseTitle || !discountPrice || !duration || !language || !category || !chaptersData) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ message: "No files uploaded" });
    }
    const findCategory = await Category.findById(category);
    if (!findCategory) {
      return res.status(404).json({ message: "Category not found" });
    }

    console.log(req.files);

    const parsedChapters = JSON.parse(chaptersData || "[]");
    const chapters = [];
    const thumbnails = req.files["thumbnails"] || [];
    const pdfs = req.files?.["pdfUrl"] || [];

    let thumbnailIndex = 0;
    let pdfIndex = 0;

    for (let i = 0; i < parsedChapters.length; i++) {
      const chapter = parsedChapters[i];
      const chapterVideos = [];
      let pdfUrl = "";

      if (chapter.videos?.length > 0) {
        for (let j = 0; j < chapter.videos.length; j++) {
          let thumbnailUrl = "";

          if (chapter.videos[j]?.thumbnail !== "") {
            if (thumbnailIndex < thumbnails.length) {
              const thumbnailFile = thumbnails[thumbnailIndex];
              if (thumbnailFile?.path) {
                try {
                  const thumbnailUpload = await uploadOnCloudinary(thumbnailFile.path, "thumbnails");
                  thumbnailUrl = thumbnailUpload?.secure_url || "";
                } catch (error) {
                  console.error("Thumbnail Upload Error:", error);
                }
              }
              thumbnailIndex++;
            }
          }

          chapterVideos.push({
            videoUrl: chapter.videos[j]?.videoUrl || "",
            title: chapter.videos[j]?.title || "Untitled Video",
            duration: chapter.videos[j]?.duration || "0:00",
            isWatched: chapter.videos[j]?.isWatched || false,
            thumbnail: thumbnailUrl,
          });
        }
      }

      if (chapter.pdfUrl !== "") {
        if (pdfIndex < pdfs.length) {
          const pdfFile = pdfs[pdfIndex];
          console.log(`Processing PDF for Chapter ${i + 1}:`, pdfFile?.path);

          if (pdfFile?.path) {
            try {
              const pdfUpload = await uploadOnCloudinary(pdfFile.path, "pdfs");
              pdfUrl = pdfUpload?.secure_url || "";
              console.log(`Uploaded PDF for Chapter ${i + 1}:`, pdfUrl);
            } catch (error) {
              console.error(`PDF Upload Error for Chapter ${i + 1}:`, error);
            }
          }
          pdfIndex++;
        }
      }

      console.log(`Chapter ${i + 1} PDF URL:`, pdfUrl);

      chapters.push({
        title: chapter?.title || "Untitled Chapter",
        description: chapter?.description || "",
        pdfUrl,
        videos: chapterVideos,
      });
    }

    let introVideoUrl = "";
    if (req.files["introVideo"]?.[0]?.path) {
      try {
        const introVideoUpload = await uploadOnCloudinary(req.files["introVideo"][0].path, "videos");
        introVideoUrl = introVideoUpload?.secure_url || "";
      } catch (error) {
        console.error("Intro Video Upload Error:", error);
      }
    }

    let introThumbnailUrl = "";
    if (req.files["introThumbnail"]?.[0]?.path) {
      try {
        const introThumbnailUpload = await uploadOnCloudinary(req.files["introThumbnail"][0].path, "thumbnails");
        introThumbnailUrl = introThumbnailUpload?.secure_url || "";
      } catch (error) {
        console.error("Intro Thumbnail Upload Error:", error);
      }
    }

    const newCourse = new Course({
      courseTitle,
      courseDescription,
      actualPrice,
      discountPrice,
      duration,
      language,
      category,
      introVideo: introVideoUrl,
      introThumbnail: introThumbnailUrl,
      chapters,
    });

    await newCourse.save();
    return res.status(201).json({ message: "Course created successfully", course: newCourse });
  } catch (error) {
    console.error("Error creating course:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// ================ Get all courses ==================
const getCourses = asynchandler(async (req, res, next) => {
  const courses = await Course.find().populate("category"); 
  res
    .status(200)
    .json(new ApiResponse(200, courses, "Courses retrieved successfully"));
});

// ================ Get course by ID =================
const getCourseById = asynchandler(async (req, res, next) => {
  const course = await Course.findById(req.params.id).populate("category"); // Populate category if needed
  if (!course) {
    return next(new ApiError(404, "Course not found"));
  }
  res
    .status(200)
    .json(new ApiResponse(200, course, "Course retrieved successfully"));
});

// ============== Update course details ==================
const updateCourse = asynchandler(async (req, res) => {
  try {
    const { courseId } = req.params;
    const { actualPrice,courseDescription, courseTitle, discountPrice, duration, language, category, chaptersData } = req.body;

    if (!courseId) {
      return res.status(400).json({ message: "Course ID is required" });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const extractPublicIdFromUrl = (url) => {
      if (!url) return null;
      const parts = url.split('/');
      return parts[parts.length - 1].split('.')[0];
    };

    let introVideoUrl = course.introVideo;
    if (req.files["introVideo"]?.[0]?.path) {
      if (course.introVideo) {
        await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introVideo));
      }
      const introVideoUpload = await uploadOnCloudinary(req.files["introVideo"][0].path, "videos");
      introVideoUrl = introVideoUpload?.secure_url || null;
    } else if (req.body.introVideo === "") {
      if (course.introVideo) {
        await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introVideo));
      }
      introVideoUrl = null;
    }

    let introThumbnailUrl = course.introThumbnail;
    if (req.files["introThumbnail"]?.[0]?.path) {
      if (course.introThumbnail) {
        await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introThumbnail));
      }
      const introThumbnailUpload = await uploadOnCloudinary(req.files["introThumbnail"][0].path, "thumbnails");
      introThumbnailUrl = introThumbnailUpload?.secure_url || null;
    } else if (req.body.introThumbnail === "") {
      if (course.introThumbnail) {
        await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introThumbnail));
      }
      introThumbnailUrl = null;
    }

    const parsedChapters = JSON.parse(chaptersData || "[]");
    const thumbnails = req.files["thumbnails"] || [];
    const pdfs = req.files["pdfUrl"] || [];
    let thumbnailIndex = 0;
    let pdfIndex = 0;

    const updatedChapters = await Promise.all(parsedChapters.map(async (chapter, i) => {
      const existingChapter = course.chapters[i] || {};
      const chapterVideos = [];
      let pdfUrl = existingChapter.pdfUrl || "";

      if (chapter.videos?.length > 0) {
        for (let j = 0; j < chapter.videos.length; j++) {
          let thumbnailUrl = existingChapter?.videos?.[j]?.thumbnail || "";

          if (chapter.videos[j]?.thumbnail !== undefined) {
            if (chapter.videos[j]?.thumbnail === "") {
              if (existingChapter?.videos?.[j]?.thumbnail) {
                await cloudinary.uploader.destroy(extractPublicIdFromUrl(existingChapter.videos[j].thumbnail));
              }
              thumbnailUrl = null;
            } else if (thumbnailIndex < thumbnails.length) {
              const thumbnailFile = thumbnails[thumbnailIndex];
              if (thumbnailFile?.path) {
                if (existingChapter?.videos?.[j]?.thumbnail) {
                  await cloudinary.uploader.destroy(extractPublicIdFromUrl(existingChapter.videos[j].thumbnail));
                }
                const thumbnailUpload = await uploadOnCloudinary(thumbnailFile.path, "thumbnails");
                thumbnailUrl = thumbnailUpload?.secure_url || null;
              }
              thumbnailIndex++;
            }
          }

          chapterVideos.push({
            videoUrl: chapter.videos[j]?.videoUrl || "",
            title: chapter.videos[j]?.title || "Untitled Video",
            duration: chapter.videos[j]?.duration || "0:00",
            isWatched: chapter.videos[j]?.isWatched || false,
            thumbnail: thumbnailUrl,
          });
        }
      }

      if (chapter.pdfUrl !== undefined) {
        if (chapter.pdfUrl === "") {
          if (existingChapter?.pdfUrl) {
            await cloudinary.uploader.destroy(extractPublicIdFromUrl(existingChapter.pdfUrl));
          }
          pdfUrl = null;
        } else if (pdfIndex < pdfs.length) {
          const pdfFile = pdfs[pdfIndex];
          if (pdfFile?.path) {
            if (existingChapter?.pdfUrl) {
              await cloudinary.uploader.destroy(extractPublicIdFromUrl(existingChapter.pdfUrl));
            }
            const pdfUpload = await uploadOnCloudinary(pdfFile.path, "pdfs");
            pdfUrl = pdfUpload?.secure_url || null;
          }
          pdfIndex++;
        }
      }

      return {
        title: chapter?.title || "Untitled Chapter",
        description: chapter?.description || "",
        pdfUrl,
        videos: chapterVideos,
      };
    }));

    course.courseTitle = courseTitle || course.courseTitle;
    course.courseDescription = courseDescription || course.courseDescription;
    course.actualPrice = actualPrice || course.actualPrice;
    course.discountPrice = discountPrice || course.discountPrice;
    course.duration = duration || course.duration;
    course.language = language || course.language;
    course.category = category || course.category;
    course.introVideo = introVideoUrl;
    course.introThumbnail = introThumbnailUrl;
    course.chapters = updatedChapters;

    await course.save();
    return res.status(200).json({ message: "Course updated successfully", course });
  } catch (error) {
    console.error("Error updating course:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// =============== Delete course =================
const deleteCourse = asynchandler(async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!courseId) {
      return res.status(400).json({ message: "Course ID is required" });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const extractPublicIdFromUrl = (url) => {
      if (!url) return null;
      const parts = url.split('/');
      return parts[parts.length - 1].split('.')[0];
    };

    if (course.introVideo) {
      await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introVideo));
    }
    if (course.introThumbnail) {
      await cloudinary.uploader.destroy(extractPublicIdFromUrl(course.introThumbnail));
    }

    for (const chapter of course.chapters) {
      if (chapter.pdfUrl) {
        await cloudinary.uploader.destroy(extractPublicIdFromUrl(chapter.pdfUrl));
      }

      for (const video of chapter.videos) {
        if (video.thumbnail) {
          await cloudinary.uploader.destroy(extractPublicIdFromUrl(video.thumbnail));
        }
      }
    }

    await Course.findByIdAndDelete(courseId);

    await User.updateMany(
      { "purchasedCourses.courseId": courseId },
      { $pull: { purchasedCourses: { courseId } } }
    );

    return res.status(200).json({ message: "Course deleted successfully" });
  } catch (error) {
    console.error("Error deleting course:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});


const getVideoId = asynchandler(async (req, res) => {
  try {
    const {videoId} = req.params;
      const response = await axios.get(`https://dev.vdocipher.com/api/videos/${videoId}/otp`, {
          headers: {
              Authorization: `Apisecret ${process.env.VDOCIPHER_API_KEY}`,
          },
      });

    return res
    .status(200)
    .json(new ApiResponse(200, response.data, "OTP retrieved"))
  } catch (error) {
      console.error("Error getting embed OTP:", error.response?.data || error.message);
  }
})



export { createCourse, getCourses, getCourseById, updateCourse, deleteCourse,getVideoId };