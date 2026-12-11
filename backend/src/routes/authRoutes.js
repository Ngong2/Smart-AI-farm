const express = require('express');
const { body } = require('express-validator');
const {
  registerUser,
  loginUser,
  loginAdmin,
  requestPasswordReset,
  resetPassword,
  getUserProfile,
  updateUserProfile
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { rateLimit } = require('express-rate-limit');
const { getEmailDeliveryStatus, verifyEmail, resendVerificationEmail } = require('../controllers/emailVerificationController');

const router = express.Router();

// Validation for registration
const registerValidation = [
  body('name').isString().bail().trim().isLength({ min: 1, max: 50 }).withMessage('Enter a name of up to 50 characters.'),
  body('email').isString().bail().trim().isEmail().withMessage('Valid email is required'),
  body('phone').optional({ values: 'null' }).isString().withMessage('Enter a valid phone number.'),
  body('location').isString().bail().trim().isIn(['Kakuma', 'Lodwar', 'Turkana', 'Other']).withMessage('Choose your location.'),
  body('farmSize').optional({ values: 'null' }).isFloat({ min: 0.1 }).withMessage('Farm size must be at least 0.1 acres.'),
  body('primaryCrops').notEmpty().withMessage('Primary crops are required'),
  body('password').isString().bail().isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];

// Validation for login
const loginValidation = [
  body('email').isString().bail().trim().isEmail().withMessage('Valid email is required'),
  body('password').isString().bail().notEmpty().withMessage('Password is required')
];

// Validation for admin login
const adminLoginValidation = [
  body('username').notEmpty().withMessage('Admin username is required'),
  body('password').notEmpty().withMessage('Admin password is required')
];

const passwordResetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again later.'
  }
});

const passwordResetRequestValidation = [
  body('email').isString().bail().trim().isEmail()
];

const passwordResetValidation = [
  body('password').isString().bail().isLength({ min: 6 })
];

const verificationRateLimit = (limit, message) => rateLimit({
  windowMs: 15 * 60 * 1000,
  limit,
  message: { success: false, message }
});

// Public routes
router.post('/register', verificationRateLimit(10, 'Too many registration attempts. Please try again later.'), registerValidation, registerUser);
router.post('/login', loginValidation, loginUser);
router.post('/admin-login', adminLoginValidation, loginAdmin);
router.get('/email-delivery-status', getEmailDeliveryStatus);
router.post('/verify-email', verificationRateLimit(20, 'Too many verification attempts. Please try again later.'), verifyEmail);
router.post('/resend-verification', verificationRateLimit(5, 'Too many requests for a verification email. Please try again later.'), resendVerificationEmail);
router.post(
  '/forgot-password',
  passwordResetRequestLimiter,
  passwordResetRequestValidation,
  requestPasswordReset
);
router.post('/reset-password/:token', passwordResetValidation, resetPassword);

// Private routes
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);

module.exports = router;
