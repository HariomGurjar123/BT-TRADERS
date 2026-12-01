import express from 'express';
import {
  getAllOffers,
  getOfferById,
  createOffer,
  updateOffer,
  getActiveOffer
} from '../Controller/offerController.js';
import { auth } from '../Middlewear/auth.js';

const router = express.Router();

// Public route - no authentication required
router.get('/active', getActiveOffer);

// Protected routes - require authentication
router.get('/', auth, getAllOffers);
router.get('/:offerId', auth, getOfferById);
router.post('/', auth, createOffer);
router.put('/:offerId', auth, updateOffer);

export default router;
