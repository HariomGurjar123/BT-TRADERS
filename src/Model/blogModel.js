import mongoose from "mongoose";

const blogSchema = new mongoose.Schema(
  {
    authorName:{
      type:String
    },
    duration:{
      type:String
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    images: {
      type: [String], 
      required: false, 
    },
    content: {
      type: String,
      required: true,
    },
  },
  { timestamps: true } 
);

export default mongoose.model("Blog", blogSchema);
