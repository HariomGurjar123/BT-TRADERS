import Offer from '../Model/offerModel.js';
import asynchandler from '../Utils/asyncHandler.js';
import { ApiResponse } from '../Utils/apiResponse.js';
import { ApiError } from '../Utils/apiError.js';

// @desc    Get all offers with filters
// @route   GET /api/offers
// @access  Private (Admin)
const getAllOffers = asynchandler(async (req, res) => {
  const { status, type, page = 1, limit = 10 } = req.query;

  // Build query
  const query = {};
  
  if (status) {
    query.isActive = status === 'ACTIVE';
  }
  
  if (type) {
    query.offerType = type;
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Get offers with pagination
  const offers = await Offer.find(query)
    .sort({ priority: 1, createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit))
    .select('-__v');

  // Get total count for pagination
  const total = await Offer.countDocuments(query);

  res.status(200).json({
    success: true,
    data: offers,
    total,
    page: parseInt(page),
    limit: parseInt(limit)
  });
});

// @desc    Get single offer by ID
// @route   GET /api/offers/:offerId
// @access  Private (Admin)
const getOfferById = asynchandler(async (req, res) => {
  const { offerId } = req.params;

  const offer = await Offer.findOne({ offerId }).select('-__v');

  if (!offer) {
    throw new ApiError(404, `Offer with ID '${offerId}' not found`);
  }

  res.status(200).json({
    success: true,
    data: offer
  });
});

// @desc    Create new offer
// @route   POST /api/offers
// @access  Private (Admin)
const createOffer = asynchandler(async (req, res) => {
  const {
    offerName,
    offerType,
    isActive,
    startDateTime,
    endDateTime,
    timezone,
    autoActivate,
    autoDeactivate,
    title,
    subtitle,
    description,
    bannerImage,
    icon,
    backgroundColor,
    gradientColors,
    borderColor,
    discountText,
    features,
    ctaButtonText,
    ctaButtonLink,
    ctaButtonColor,
    showConfetti,
    confettiDuration,
    showTimer,
    popupDelay,
    priority
  } = req.body;

  // Validate required fields
  if (!offerName || !offerType || !title || !description || !startDateTime || 
      !endDateTime || !discountText || !ctaButtonText || !ctaButtonLink) {
    throw new ApiError(400, 'All required fields must be provided');
  }

  // Validate dates
  const start = new Date(startDateTime);
  const end = new Date(endDateTime);
  
  if (end <= start) {
    throw new ApiError(400, 'End date must be after start date');
  }

  // If setting this offer as active, deactivate all others
  if (isActive) {
    await Offer.updateMany({}, { isActive: false });
  }

  // Create offer
  const offer = await Offer.create({
    offerName,
    offerType,
    isActive: isActive || false,
    startDateTime: start,
    endDateTime: end,
    timezone: timezone || 'Asia/Kolkata',
    autoActivate: autoActivate !== undefined ? autoActivate : true,
    autoDeactivate: autoDeactivate !== undefined ? autoDeactivate : true,
    title,
    subtitle,
    description,
    bannerImage,
    icon,
    backgroundColor,
    gradientColors,
    borderColor,
    discountText,
    features,
    ctaButtonText,
    ctaButtonLink,
    ctaButtonColor,
    showConfetti: showConfetti || false,
    confettiDuration: confettiDuration || 3000,
    showTimer: showTimer || false,
    popupDelay: popupDelay || 0,
    priority: priority || 1,
    createdBy: req.user?._id
  });

  res.status(201).json({
    success: true,
    message: 'Offer created successfully',
    data: offer
  });
});

// @desc    Update offer
// @route   PUT /api/offers/:offerId
// @access  Private (Admin)
const updateOffer = asynchandler(async (req, res) => {
  const { offerId } = req.params;

  // Find offer
  const offer = await Offer.findOne({ offerId });

  if (!offer) {
    throw new ApiError(404, `Offer with ID '${offerId}' not found`);
  }

  // If setting this offer as active, deactivate all others
  if (req.body.isActive === true) {
    await Offer.updateMany({ offerId: { $ne: offerId } }, { isActive: false });
  }

  // Validate dates if provided
  const startDateTime = req.body.startDateTime || offer.startDateTime;
  const endDateTime = req.body.endDateTime || offer.endDateTime;
  
  const start = new Date(startDateTime);
  const end = new Date(endDateTime);
  
  if (end <= start) {
    throw new ApiError(400, 'End date must be after start date');
  }

  // Update offer
  const updatedOffer = await Offer.findOneAndUpdate(
    { offerId },
    { ...req.body },
    { new: true, runValidators: true }
  ).select('-__v');

  res.status(200).json({
    success: true,
    message: 'Offer updated successfully',
    data: updatedOffer
  });
});

// @desc    Get active offer (Public)
// @route   GET /api/offers/active
// @access  Public
const getActiveOffer = asynchandler(async (req, res) => {
  const currentDate = new Date();

  // Find active offer within date range
  const offer = await Offer.findOne({
    isActive: true,
    startDateTime: { $lte: currentDate },
    endDateTime: { $gte: currentDate }
  })
  .sort({ priority: 1 })
  .select('-__v -createdBy');

  res.status(200).json({
    success: true,
    data: offer || null
  });
});

export {
  getAllOffers,
  getOfferById,
  createOffer,
  updateOffer,
  getActiveOffer
};
