import Feedback from "../Model/feedbackModel.js";
import Course from "../Model/courseModel.js"; // Import Course model to validate course
import { ApiError } from "../Utils/apiError.js";
import { ApiResponse } from "../Utils/apiResponse.js";
import asynchandler from "../Utils/asyncHandler.js";
// import User from "../Model/userModel.js";
import mongoose from "mongoose";

const addReview = asynchandler(async (req, res) => {
  try {
      const { courseId, rating, comment, userId } = req.body;

      let feedback = await Feedback.findOne({ courseId });

      if (!feedback) {
          feedback = new Feedback({ courseId, reviews: [] });
      }

      // नया review जोड़ें
      feedback.reviews.push({ userId, rating, comment });

      // totalRatings & averageRating अपडेट करें
      feedback.ratings.totalRatings += 1;
      const totalRatingSum = feedback.reviews.reduce((sum, review) => sum + review.rating, 0);
      feedback.ratings.averageRatings = totalRatingSum / feedback.ratings.totalRatings;

      await feedback.save();

      // Course में averageRating, totalRatings, और totalReviews अपडेट करें
      await Course.findByIdAndUpdate(courseId, {
          $set: {
              averageRating: feedback.ratings.averageRatings,
              totalRatings: feedback.ratings.totalRatings,
              totalReviews: feedback.reviews.length
          }
      });

      res.status(201).json({ message: "Review added successfully", feedback });

  } catch (error) {
      res.status(500).json({ message: "Internal Server Error", error });
  }
})

const getAllFeedback = asynchandler(async (req, res) => {
 
  const {courseId} = req.params;

  if(!courseId)
  {
    throw new ApiError(404,"course id is required")
  }

  const feedbacks = await Feedback.find({courseId:courseId})
  .populate("reviews.userId")

  res.status(200).json(
    new ApiResponse(200, feedbacks, "Feedbacks fetched successfully")
  );
});

// Delete Feedback (DELETE)
const deleteFeedback = asynchandler(async (req, res) => {
  try {
    const { courseId } = req.body;
    const userId = req.user._id; // Authenticated user ID

    if (!courseId) {
        return res.status(400).json({ message: "Course ID is required" });
    }

    let feedback = await Feedback.findOne({ courseId });

    if (!feedback) {
        return res.status(404).json({ message: "No feedback found for this course" });
    }

    // Check if review exists
    const reviewIndex = feedback.reviews.findIndex(review => review.userId.toString() === userId.toString());
    if (reviewIndex === -1) {
        return res.status(404).json({ message: "Review not found" });
    }

    const removedReview = feedback.reviews.splice(reviewIndex, 1)[0];

    feedback.ratings.totalRatings -= 1;
    const totalRatingSum = feedback.reviews.reduce((sum, review) => sum + review.rating, 0);
    feedback.ratings.averageRatings = feedback.reviews.length > 0 ? totalRatingSum / feedback.reviews.length : 0;

    await feedback.save();

    await Course.findByIdAndUpdate(courseId, {
        $set: {
            averageRating: feedback.ratings.averageRatings,
            totalRatings: feedback.ratings.totalRatings,
            totalReviews: feedback.reviews.length
        }
    });

    res.status(200).json({ message: "Review deleted successfully", feedback });

} catch (error) {
    res.status(500).json({ message: "Internal Server Error", error });
}
});

export { addReview, getAllFeedback, deleteFeedback };
