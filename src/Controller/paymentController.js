import Razorpay from 'razorpay';
import crypto from 'crypto';
import Payment from '../Model/paymentModel.js';
import Course from '../Model/courseModel.js';
import { ApiResponse } from '../Utils/apiResponse.js';
import { ApiError } from '../Utils/apiError.js';
import User from "../Model/userModel.js";
import asynchandler from '../Utils/asyncHandler.js';
import mongoose from 'mongoose';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});
 

export const createOrder = asynchandler(async (req, res) => {
    try {
        const { courseId } = req.body;
        const { userId } = req.params;

        const findUser = await User.findById(userId);
        if (!findUser) {
            throw new ApiError(404, 'User not found');
        }

        const course = await Course.findById(courseId);
        if (!course) {
            throw new ApiError(404, 'Course not found');
        }

        const totalAmount = course.discountPrice * 100
        const order = await razorpay.orders.create({
            amount:totalAmount,
            currency: 'INR',
            receipt: `rcpt_${courseId}_${userId}`.slice(0, 40),
            payment_capture: 1
        });

        console.log("Razorpay Order:", JSON.stringify(order, null, 2));  // Debugging

        if (!order || !order.id) {
            throw new ApiError(500, "Failed to create order in Razorpay");
        }

        // ✅ Save order details in database
        const payment = await Payment.create({
            userId,
            courseId,
            paymentStatus: 'pending',
            amount: totalAmount / 100,
            currency: 'INR',
            orderId: order.id,
            razorpayPaymentId:null
        });

        // Set response header explicitly
        res.setHeader('Content-Type', 'application/json');

        return res.status(200).json(new ApiResponse(200, { order, payment }, 'Order created successfully'));

    } catch (error) {
        console.error("Error in createOrder:", error);
        return res.status(500).json(new ApiResponse(500, {}, error.message || "Something went wrong"));
    }
});


export const verifyPayment = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        console.log("Payment Verification Data:", req.body);

        // Verify the payment signature
        const body = razorpay_order_id + "|" + razorpay_payment_id;
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(body)
            .digest('hex');
        
        if (expectedSignature !== razorpay_signature) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json(new ApiResponse(400, null, 'Invalid payment signature'));
        }

        // Find and validate the payment
        const payment = await Payment.findOne({ orderId: razorpay_order_id }).session(session);
        if (!payment) {
            await session.abortTransaction();
            session.endSession();
            throw new ApiError(404, "Payment record not found in database");
        }

        // Check if payment is already processed
        if (payment.paymentStatus === 'successful') {
            await session.abortTransaction();
            session.endSession();
            return res.status(200).json(new ApiResponse(200, payment, 'Payment already processed'));
        }

        // Find the course
        const course = await Course.findById(payment.courseId).session(session);
        if (!course) {
            await session.abortTransaction();
            session.endSession();
            throw new ApiError(404, "Course not found");
        }

        // Find the user
        const user = await User.findById(payment.userId).session(session);
        if (!user) {
            await session.abortTransaction();
            session.endSession();
            throw new ApiError(404, "User not found");
        }

        // Check if course is already purchased
        const alreadyPurchased = user.purchasedCourses.some(
            pc => pc.courseId.toString() === payment.courseId.toString()
        );

        if (alreadyPurchased) {
            await session.abortTransaction();
            session.endSession();
            return res.status(200).json(new ApiResponse(200, payment, 'Course already purchased'));
        }

        // Update payment status - FIXED: Using 'successful' instead of 'paid'
        payment.razorpayPaymentId = razorpay_payment_id;
        payment.razorpaySignature = razorpay_signature;
        payment.paymentStatus = 'successful';
        payment.paymentDate = new Date();
        await payment.save({ session });

        // Add course to user's purchased courses
        user.purchasedCourses.push({
            courseId: payment.courseId,
            courseName: course.courseTitle,
            purchasedDate: new Date(),
            watchedVideos: []
        });

        await user.save({ session });
        await session.commitTransaction();

        console.log(`Successfully processed payment ${payment._id} for user ${user._id} and course ${course._id}`);

        return res.status(200).json(new ApiResponse(200, {
            payment,
            user: {
                _id: user._id,
                username: user.username,
                email: user.email,
                purchasedCourses: user.purchasedCourses
            }
        }, 'Payment verified and course enrolled successfully'));

    } catch (error) {
        await session.abortTransaction();
        console.error("Payment Verification Error:", {
            error: error.message,
            stack: error.stack,
            body: req.body
        });
        return res.status(error.statusCode || 500).json(new ApiResponse(
            error.statusCode || 500,
            null,
            error.message || "Internal server error"
        ));
    } finally {
        session.endSession();
    }
};


// Handle Webhook
export const handleWebhook = async (req, res) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];
    const payload = JSON.stringify(req.body);

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    if (signature === expectedSignature) {
      const event = req.body;

      // Handle the event (e.g., payment.captured)
      if (event.event === 'payment.captured') {
        await Payment.findOneAndUpdate(
          { orderId: event.payload.payment.entity.order_id },
          { 
            razorpayPaymentId: event.payload.payment.entity.id, 
            paymentStatus: 'successful',
            paymentDate: new Date()
          },
          { new: true }
        );
      }

      res.status(200).json({ success: true });
    } else {
      res.status(400).json({ success: false, message: 'Invalid webhook signature' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

