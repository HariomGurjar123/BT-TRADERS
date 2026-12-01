import mongoose,{Schema} from "mongoose";

const FeedbackSchema = new mongoose.Schema(
  {
      courseId: {
        type: Schema.Types.ObjectId,
        ref: "Course",
        required:true
      },
      ratings:{
          averageRatings:{type:Number,default:0},
          totalRatings:{type:Number,default:0}
       },
       reviews:[
           {
               userId:{
                   type: Schema.Types.ObjectId,
                   ref: 'User',
                   required:true
               },
               rating:{type:Number,min:1,max:5},
               comment:{type:String},
               ratingDate:{
                type:Date,
                default:Date.now()
              }
           }
       ]
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Feedback", FeedbackSchema);
