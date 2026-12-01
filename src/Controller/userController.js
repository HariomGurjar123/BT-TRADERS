import nodemailer from "nodemailer";
import User from "../Model/userModel.js";
import asynchandler from "../Utils/asyncHandler.js";
import { ApiError } from "../Utils/apiError.js";
import { ApiResponse } from "../Utils/apiResponse.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Course from "../Model/courseModel.js";


const sendEmail = async (mailOptions) => {
  // Check if email configuration is available
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_PORT || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error("Email configuration is missing. Please set EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASS environment variables.");
  }

  // Try with SSL configuration first
  let transporter;
  try {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      tls: {
        // Do not fail on invalid certs
        rejectUnauthorized: false,
        ciphers: 'SSLv3'
      },
      // Additional options for SSL issues
      ignoreTLS: false,
      requireTLS: true
    });
  } catch (error) {
    // Fallback configuration without TLS
    console.log("Primary configuration failed, trying fallback...");
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      tls: {
        rejectUnauthorized: false
      },
      ignoreTLS: true
    });
  }

  await transporter.sendMail(mailOptions);
};

const sendRegistrationEmail = async (email, username, enrollmentNumber) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: "Welcome to the BT-Traders!",
    text: `Dear ${username},\n\nWelcome to the BT-Traders! Your enrollment number is ${enrollmentNumber}.
   
   Please keep this number safe as it will be required for future references.
   
   Best Regards,
   BT-Traders Team`,

  html: `
    <p>Dear ${username},</p>
    <p>Welcome to <strong>BT-Traders</strong>! Your enrollment number is <strong>${enrollmentNumber}</strong>.</p>
    <p>Please keep this number safe as it will be required for future references.</p>
    <br>
    <p>Best Regards,<br>BT-Traders Team</p>
  `,
  };
  await sendEmail(mailOptions);
};

const sendOtpEmail = async (email, otp) => {
  try {
    const mailOptions = {
      from: `"BT-Traders" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Verification Code - BT-Traders",
      text: `Dear User,\n\nYour One-Time Password (OTP) is: ${otp}.\n\nThis code is valid for a limited time. Please do not share it with anyone.\n\nBest Regards,\nBT-Traders`,
      html: `
        <p>Dear User,</p>
        <p>Your One-Time Password (OTP) is: <strong>${otp}</strong></p>
        <p>This code is valid for a limited time. Please do not share it with anyone.</p>
        <p>Best Regards,<br>BT-Traders</p>
      `,
    };

    await sendEmail(mailOptions);
    console.log(`OTP email sent to ${email}`);
  } catch (error) {
    console.error("Error sending OTP email:", error);
    throw new Error(`Failed to send OTP email: ${error.message}`);
  }
};


const otpStore = new Map();

const generateOTP = () => ({
  otp: Math.floor(100000 + Math.random() * 900000).toString(),
  expiresAt: Date.now() + 5 * 60 * 1000,
});

// =================== Sign Up Function =====================
const signUpUser = asynchandler(async (req, res) => {
  const { username, email, number, password, role } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(400, "User already exists");
  }

  const otpDetails = generateOTP();
  const hashedPassword = await bcrypt.hash(password, 10);

  otpStore.set(email, {
    username,
    email,
    number,
    password: hashedPassword,
    role,
    otp: otpDetails.otp,
    expiresAt: otpDetails.expiresAt,
  });

  await sendOtpEmail(email, otpDetails.otp);

  res
    .status(201)
    .json(new ApiResponse(201, null, "OTP sent to email for verification"));
});

// ============= Verify OTP Function =============
const verifyOtp = asynchandler(async (req, res) => {
  const { email, otp, paymentStatus } = req.body;

  const userData = otpStore.get(email);

  if (!userData) {
    throw new ApiError(400, "OTP expired or invalid email");
  }

  if (userData.otp !== otp) {
    throw new ApiError(400, "Invalid OTP");
  }

  if (Date.now() > userData.expiresAt) {
    otpStore.delete(email);
    throw new ApiError(400, "OTP has expired");
  }

  let enrollmentNumber = null;
  let userType = "normal";

  if (paymentStatus) {
    enrollmentNumber = `ENROLL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    userType = "enrolled";
  }

  const newUser = new User({
    username: userData.username,
    email: userData.email,
    number: userData.number,
    password: userData.password,
    role: userData.role,
    enrollmentNumber,
    paymentStatus, 
    userType, 
  });

  await newUser.save();
  otpStore.delete(email);

  if (paymentStatus) {
    await sendRegistrationEmail(email, userData.username, enrollmentNumber);
  }

  const token = jwt.sign(
    { id: newUser._id, role: newUser.role },
    process.env.JWT_SECRET,
    { expiresIn: "5d" }
  );

  res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { user: newUser, token },
        "User registered successfully"
      )
    );
});


// =============== Login Function ================
const loginUser = asynchandler(async (req, res) => {
  const { email, password, role } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, "Invalid login credentials");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(400, "Invalid login credentials");
  }

  if (user.role !== role) {
    throw new ApiError(403, "Access denied: Role mismatch");
  }

  const token = jwt.sign(
    { _id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: "5d",
    }
  );

  user.token = token;
  user.sessionActive = true;
  await user.save();

  user.password = undefined;

  res
    .status(200)
    .json(new ApiResponse(200, { user, token }, "Login successful"));
});

// ============= Forgot Password Function ==============
const forgotPassword = asynchandler(async (req, res) => {
  const { email } = req.body;

  // Validate email is provided
  if (!email) {
    throw new ApiError(400, "Email is required");
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ApiError(400, "Invalid email format");
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, "User with this email does not exist");
  }

  const otpDetails = generateOTP();
  otpStore.set(email, { otp: otpDetails.otp, expiresAt: otpDetails.expiresAt });

  await sendOtpEmail(email, otpDetails.otp);

  res.status(200).json(new ApiResponse(200, null, "OTP sent to email"));
});

// ============== Reset Password Function ==============
const resetPassword = asynchandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;

  // Validate required fields
  if (!email || !otp || !newPassword) {
    throw new ApiError(400, "Email, OTP, and new password are required");
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ApiError(400, "Invalid email format");
  }

  // Validate password strength
  if (newPassword.length < 6) {
    throw new ApiError(400, "Password must be at least 6 characters long");
  }

  const otpData = otpStore.get(email);
  if (!otpData) {
    throw new ApiError(400, "OTP not found. Please request a new OTP");
  }

  // Check if OTP has expired
  if (Date.now() > otpData.expiresAt) {
    otpStore.delete(email);
    throw new ApiError(400, "OTP has expired. Please request a new OTP");
  }

  // Verify OTP
  if (otpData.otp !== otp) {
    throw new ApiError(400, "Invalid OTP");
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, "User not found");
  }

  // Store old password for verification (optional)
  const oldPassword = user.password;
  
  // Hash the new password
  const hashedNewPassword = await bcrypt.hash(newPassword, 10);
  user.password = hashedNewPassword;
  
  // Save the user with new password
  const savedUser = await user.save();
  
  if (!savedUser) {
    throw new ApiError(500, "Failed to update password. Please try again.");
  }

  // Verify the password was actually changed
  const isPasswordChanged = await bcrypt.compare(newPassword, savedUser.password);
  if (!isPasswordChanged) {
    throw new ApiError(500, "Password update failed. Please try again.");
  }

  console.log(`Password successfully updated for user: ${email}`);
  
  // Clean up OTP from store
  otpStore.delete(email);

  // Test login with new password to verify it works
  try {
    const testLogin = await bcrypt.compare(newPassword, savedUser.password);
    if (testLogin) {
      console.log(`Password verification successful for user: ${email}`);
    }
  } catch (error) {
    console.error("Password verification failed:", error);
  }

  res
    .status(200)
    .json(new ApiResponse(200, { 
      message: "Password reset successfully",
      email: email,
      timestamp: new Date().toISOString(),
      passwordUpdated: true
    }, "Password has been successfully updated. You can now login with your new password."));
});

const updateCourse = asynchandler(async(req,res)=>{
  const {id} = req.params;
  if(!id)
  {
    throw new ApiError(400,"Id is required")
  }
  const {purchasedCourses} = req.body;
  for(const c of purchasedCourses)
  {
     const findCourse = await Course.findById(c.courseId)
     if(!findCourse)
     {
      throw new ApiError(404,"Course not found")
     }
  }

  const user = await User.findByIdAndUpdate(id,
    {
      purchasedCourses
    },
    {
      new:true
    })

  if(!user)
  {
    throw new ApiError(500,"user not found")
  }
  
  return res
  .status(200)
  .json(new ApiResponse(200,user,"course added in user"))

})

// =============== Logout Function ================
const logoutUser = asynchandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, "User not found");
  }

  user.token = "";
  user.sessionActive = false;
  await user.save();

  res.status(200).json(new ApiResponse(200, null, "Logged out successfully"));
});

// ============== Get All Users Function ===================
const getAllUsers = asynchandler(async (req, res) => {
  const users = await User.find({ role: { $ne: "admin" } }).sort({
    createdAt: -1,
  })
  .populate("purchasedCourses.courseId")

  res
    .status(200)
    .json(new ApiResponse(200, users, "Users fetched successfully"));
});

const getUser = asynchandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id)
  .populate("purchasedCourses.courseId")
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  res.status(200).json(new ApiResponse(200, user, "User fetched successfully"));
});

const markVideoAsWatched = asynchandler(async (req, res) => {
  try {
      const { userId, courseId, videoId } = req.body;

      const user = await User.findOneAndUpdate(
          { _id: userId, "purchasedCourses.courseId": courseId },
          { $addToSet: { "purchasedCourses.$.watchedVideos": videoId } },
          { new: true }
      );

      if (!user) {
          return res.status(404).json({ success: false, message: "User or Course not found" });
      }

      return res.status(200).json({ success: true, message: "Video marked as watched" });

  } catch (error) {
      console.error("Error marking video as watched:", error);
      return res.status(500).json({ success: false, message: error.message });
  }
})

const getWatchedVideos = async (req, res) => {
    try {
        const { userId, courseId } = req.params;

        const user = await User.findOne(
            { _id: userId, "purchasedCourses.courseId": courseId },
            { "purchasedCourses.$": 1 }
        );

        if (!user) {
            return res.status(404).json({ success: false, message: "User or Course not found" });
        }

        return res.status(200).json({ success: true, watchedVideos: user.purchasedCourses[0].watchedVideos });

    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

const assignCourseToUser = asynchandler(async (req, res) => {
  const { userId, courseId } = req.body;

  // Find user
  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  // Find course
  const course = await Course.findById(courseId);
  if (!course) {
    return res.status(404).json({ message: "Course not found" });
  }

  // Check if user already has this course
  const alreadyHasCourse = user.purchasedCourses.some(
    (purchased) => purchased.courseId.toString() === courseId
  );

  if (alreadyHasCourse) {
    return res.status(400).json({ message: "User already has this course" });
  }

  // Assign course directly
  user.purchasedCourses.push({
    courseId: course._id,
    courseName: course.courseTitle,
    purchasedDate: new Date(),
    watchedVideos: []
  });

  await user.save();

  return res.status(200).json({ 
    message: "Course assigned successfully", 
    user: user 
  });
});


export {
  signUpUser,
  verifyOtp,
  loginUser,
  forgotPassword,
  resetPassword,
  logoutUser,
  updateCourse,
  getAllUsers,
  getUser,
  markVideoAsWatched,
  getWatchedVideos,
  assignCourseToUser
};
