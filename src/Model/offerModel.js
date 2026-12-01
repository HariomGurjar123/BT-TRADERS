import mongoose from 'mongoose';

const featureSchema = new mongoose.Schema({
  icon: {
    type: String,
    required: true
  },
  text: {
    type: String,
    required: true
  },
  backgroundColor: {
    type: String,
    default: '#ffffff'
  }
}, { _id: false });

const offerSchema = new mongoose.Schema({
  offerId: {
    type: String,
    unique: true
  },
  offerName: {
    type: String,
    required: true,
    minlength: 3,
    trim: true
  },
  offerType: {
    type: String,
    enum: ['FESTIVAL', 'BIRTHDAY', 'SEASONAL', 'FLASH_SALE', 'CUSTOM'],
    required: true
  },
  isActive: {
    type: Boolean,
    default: false
  },
  startDateTime: {
    type: Date,
    required: true
  },
  endDateTime: {
    type: Date,
    required: true
  },
  timezone: {
    type: String,
    default: 'Asia/Kolkata'
  },
  autoActivate: {
    type: Boolean,
    default: true
  },
  autoDeactivate: {
    type: Boolean,
    default: true
  },
  title: {
    type: String,
    required: true,
    minlength: 5,
    trim: true
  },
  subtitle: {
    type: String,
    trim: true
  },
  description: {
    type: String,
    required: true,
    minlength: 10,
    trim: true
  },
  bannerImage: {
    type: String,
    trim: true
  },
  icon: {
    type: String,
    trim: true
  },
  backgroundColor: {
    type: String,
    default: '#ffffff'
  },
  gradientColors: {
    type: [String],
    validate: {
      validator: function(array) {
        return !array || array.length <= 3;
      },
      message: 'Maximum 3 gradient colors allowed'
    }
  },
  borderColor: {
    type: String,
    default: '#000000'
  },
  discountText: {
    type: String,
    required: true,
    minlength: 2,
    trim: true
  },
  features: [featureSchema],
  ctaButtonText: {
    type: String,
    required: true,
    minlength: 3,
    trim: true
  },
  ctaButtonLink: {
    type: String,
    required: true,
    trim: true
  },
  ctaButtonColor: {
    type: String,
    default: '#000000'
  },
  showConfetti: {
    type: Boolean,
    default: false
  },
  confettiDuration: {
    type: Number,
    default: 3000,
    min: 0
  },
  showTimer: {
    type: Boolean,
    default: false
  },
  popupDelay: {
    type: Number,
    default: 0,
    min: 0
  },
  priority: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Index for faster queries
offerSchema.index({ isActive: 1, priority: -1 });
offerSchema.index({ offerType: 1 });
offerSchema.index({ startDateTime: 1, endDateTime: 1 });

// Pre-save hook to generate offerId
offerSchema.pre('save', function(next) {
  if (!this.offerId) {
    this.offerId = `OFFER_${Date.now()}`;
  }
  next();
});

const Offer = mongoose.model('Offer', offerSchema);

export default Offer;
