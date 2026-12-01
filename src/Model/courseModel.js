import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    courseTitle: { type: String, required: true },
    courseDescription:{type:String,required:false},
    actualPrice: { type: Number, required: true },
    discountPrice: { type: Number, required: true },
    duration: { type: String, required: true },
    language: { type: String, required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref:"Category", required: true },
    introThumbnail: { type: String, required: false },
    introVideo: { type: String, required: false },
    chapters: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
        pdfUrl: { type: String, required: false },
        videos: [
          {
            videoUrl: { type: String, default:"" },
            title: { type: String, required: true },
            thumbnail: { type: String, required:  false},
            duration: { type: String, required: true },
            isWatched: { type: Boolean, default: false },
          }
        ],
      }
    ],
    averageRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const Course = mongoose.model("Course", courseSchema);
export default Course;