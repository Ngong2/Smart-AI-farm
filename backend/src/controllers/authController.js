const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { validationResult } = require('express-validator');
const { sendPasswordResetEmail } = require('../utils/email');
const { startEmailVerification, logDeliveryFailure } = require('./emailVerificationController');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d'
  });
};

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const invalidPasswordResetLink = { success: false, code: 'INVALID_RESET_LINK', message: 'This password reset link is invalid or has expired.' };

const getAdminCredentials = () => {
  const email = (process.env.ADMIN_EMAIL || '').trim();

  return {
    username: (process.env.ADMIN_USERNAME || '').trim(),
    password: process.env.ADMIN_PASSWORD,
    email: isValidEmail(email) ? email : ''
  };
};

async function respondWithRegistrationVerification(user, res, status) {
  let verificationEmailSent = null;
  try {
    if (await startEmailVerification(user, user.email)) verificationEmailSent = true;
  } catch (error) {
    logDeliveryFailure(error);
    verificationEmailSent = false;
  }

  return res.status(status).json({
    success: true,
    data: { email: user.email, verificationRequired: true, verificationEmailSent }
  });
}

/*
 REGISTER USER
*/
const registerUser = async (req, res) => {
  try {

    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(({ msg, path }) => ({ msg, path }))
      });
    }

    let { name, email, phone, location, farmSize, primaryCrops, password } = req.body;
    email = email.trim().toLowerCase();
    phone = phone?.trim() || undefined;

    if (farmSize) {
      farmSize = parseFloat(farmSize);
    }

    if (primaryCrops) {
      if (typeof primaryCrops === "string") {
        primaryCrops = primaryCrops.split(",").map(c => c.trim());
      }

      if (!Array.isArray(primaryCrops) || !primaryCrops.length || primaryCrops.some((crop) => typeof crop !== 'string' || !crop.trim())) {
        return res.status(400).json({
          success: false,
          message: 'Choose at least one valid crop.'
        });
      }
    }

    const userExists = await User.findOne({ email }).select('+password');

    if (userExists) {
      const pendingVerification = userExists.role === 'farmer' && userExists.emailVerified === false;
      if (pendingVerification && userExists.password && await userExists.matchPassword(password)) {
        return respondWithRegistrationVerification(userExists, res, 200);
      }
      return res.status(400).json({
        success: false,
        code: userExists.emailVerified === false ? 'EMAIL_VERIFICATION_REQUIRED' : 'EMAIL_ALREADY_REGISTERED',
        field: 'email',
        message: userExists.emailVerified === false ? 'This email is already registered. Request a verification code to finish setting up your account.' : 'An account already exists with this email.'
      });
    }

    if (phone) {
      const phoneExists = await User.findOne({ phone });

      if (phoneExists) {
        return res.status(400).json({
          success: false,
          field: 'phone',
          message: "Phone number already in use"
        });
      }
    }

    const user = await User.create({
      name,
      email,
      phone,
      location,
      farmSize,
      primaryCrops,
      password,
      emailVerified: false
    });

    return respondWithRegistrationVerification(user, res, 201);

  } catch (error) {
    if (error.code === 11000) {
      const field = error.keyPattern?.phone ? 'phone' : 'email';
      const message = field === 'phone' ? 'Phone number already in use.' : 'An account already exists with this email.';
      return res.status(409).json({ success: false, field, message });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: 'Check your name, location, farm size, and selected crops.' });
    }
    console.error('[registerUser]', error.code || error.name);

    res.status(500).json({
      success: false,
      message: "Server error during registration"
    });
  }
};

/*
 LOGIN USER
*/
const loginUser = async (req, res) => {
  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address and password.' });
    }
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }
    if (user.role === 'farmer' && user.emailVerified === false) {
      return res.status(403).json({ success: false, code: 'EMAIL_VERIFICATION_REQUIRED', message: 'Verify your email address before signing in.' });
    }

    res.json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        farmSize: user.farmSize,
        primaryCrops: user.primaryCrops,
        language: user.language,
        role: user.role,
        token: generateToken(user._id)
      }
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error during login"
    });

  }
};

/*
 ADMIN LOGIN
*/
const loginAdmin = async (req, res) => {
  try {

    const { username, password } = req.body;
    const adminCredentials = getAdminCredentials();

    if (!adminCredentials.username || !adminCredentials.password || !adminCredentials.email) {
      return res.status(503).json({ success: false, message: 'Admin sign-in is unavailable.' });
    }

    if (
      username !== adminCredentials.username ||
      password !== adminCredentials.password
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid admin username or password"
      });
    }

    let admin = await User.findOne({
      email: adminCredentials.email,
      role: 'admin'
    }).select("+password");

    if (!admin) {
      admin = await User.create({
        name: 'Smart Farm AI Admin',
        email: adminCredentials.email,
        location: 'Turkana',
        farmSize: 1,
        primaryCrops: ['maize'],
        password: adminCredentials.password,
        role: 'admin'
      });
    } else if (!(await admin.matchPassword(adminCredentials.password))) {
      admin.password = adminCredentials.password;
      await admin.save();
    }

    res.json({
      success: true,
      data: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        location: admin.location,
        farmSize: admin.farmSize,
        primaryCrops: admin.primaryCrops,
        language: admin.language,
        role: admin.role,
        token: generateToken(admin._id)
      }
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error during admin login"
    });

  }
};

/*
 REQUEST PASSWORD RESET
*/
const requestPasswordReset = async (req, res) => {
  const genericResponse = {
    success: true,
    message: 'If this email matches an account, check your inbox or spam folder for a password reset link.'
  };

  try {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid email address.'
      });
    }

    const email = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email });

    if (!user) {
      return res.json(genericResponse);
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    const now = Date.now();
    const account = { _id: user._id, email: user.email };
    const delivery = { ...account, 'passwordResetDelivery.tokenHash': resetTokenHash };
    // Keep the previous link active until the mail server accepts its replacement.
    const claimed = await User.updateOne(
      {
        ...account,
        $or: [
          { passwordResetDelivery: { $exists: false } },
          { 'passwordResetDelivery.expires': { $lte: new Date(now) } }
        ]
      },
      { $set: { passwordResetDelivery: { tokenHash: resetTokenHash, expires: new Date(now + 2 * 60 * 1000) } } }
    );
    if (!claimed.matchedCount) return res.json(genericResponse);

    try {
      await sendPasswordResetEmail(user.email, resetToken, req.get('Origin'));
    } catch (error) {
      console.error('[requestPasswordReset] Delivery failed:', error.code || error.name);
      await User.updateOne(delivery, { $unset: { passwordResetDelivery: '' } });
      return res.json(genericResponse);
    }

    await User.updateOne(delivery, {
      $set: { passwordResetTokenHash: resetTokenHash, passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000) },
      $unset: { passwordResetDelivery: '' }
    });
    return res.json(genericResponse);
  } catch (error) {
    console.error('[requestPasswordReset]', error.code || error.name);
    return res.status(500).json({
      success: false,
      message: 'Unable to send a password reset email right now. Please try again later.'
    });
  }
};

/*
 RESET PASSWORD
*/
const resetPassword = async (req, res) => {
  try {
    if (!/^[a-f0-9]{64}$/.test(req.params.token)) {
      return res.status(400).json(invalidPasswordResetLink);
    }
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Enter a password with at least 6 characters.'
      });
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');
    const tokenIsActive = () => {
      const expires = { $gt: new Date() };
      return { $or: [
        { passwordResetTokenHash: tokenHash, passwordResetExpires: expires },
        { 'passwordResetDelivery.tokenHash': tokenHash, 'passwordResetDelivery.expires': expires }
      ] };
    };
    const user = await User.findOne(tokenIsActive());

    if (!user) {
      return res.status(400).json(invalidPasswordResetLink);
    }

    user.password = req.body.password;
    for (const field of ['passwordResetTokenHash', 'passwordResetExpires', 'passwordResetDelivery']) {
      user.set(field, undefined);
      user.markModified(field);
    }
    user.$where = { email: user.email, ...tokenIsActive() };
    await user.save();

    return res.json({
      success: true,
      message: 'Your password has been reset. You can now sign in.'
    });
  } catch (error) {
    if (error.name === 'DocumentNotFoundError') {
      return res.status(400).json(invalidPasswordResetLink);
    }
    console.error('Password reset error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to reset your password right now. Please try again later.'
    });
  }
};

/*
 GET PROFILE
*/
const getUserProfile = async (req, res) => {

  try {

    const user = await User.findById(req.user._id).select('name email phone location farmSize primaryCrops language role emailVerified createdAt');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.json({
      success: true,
      data: user
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error"
    });

  }
};

/*
 UPDATE PROFILE
*/
const updateUserProfile = async (req, res) => {

  try {

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const nextEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const changingEmail = Boolean(req.body.email && nextEmail !== user.email);
    if (changingEmail && !isValidEmail(nextEmail)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    const requiresVerification = changingEmail && user.role === 'farmer';
    if (requiresVerification && await User.exists({ email: nextEmail, _id: { $ne: user._id } })) {
      return res.status(409).json({ success: false, message: 'An account already exists with this email.' });
    }

    user.name = req.body.name || user.name;
    if (changingEmail && !requiresVerification) user.email = nextEmail;
    user.phone = req.body.phone || user.phone;
    user.location = req.body.location?.trim() || user.location;

    if (req.body.farmSize) {
      user.farmSize = parseFloat(req.body.farmSize);
    }

    if (req.body.primaryCrops) {
      let crops = req.body.primaryCrops;

      if (typeof crops === "string") {
        crops = crops.split(",").map(c => c.trim());
      }

      user.primaryCrops = crops;
    }

    user.language = req.body.language || user.language;

    if (req.body.password) {
      user.password = req.body.password;
    }

    const updatedUser = await user.save();
    let verification = {};
    if (requiresVerification) {
      let verificationEmailSent = false;
      try {
        verificationEmailSent = await startEmailVerification(updatedUser, nextEmail);
      } catch (error) {
        logDeliveryFailure(error);
      }
      verification = { verificationRequired: true, verificationEmailSent };
    }

    res.json({
      success: true,
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        location: updatedUser.location,
        farmSize: updatedUser.farmSize,
        primaryCrops: updatedUser.primaryCrops,
        language: updatedUser.language,
        role: updatedUser.role,
        ...verification,
        token: generateToken(updatedUser._id)
      }
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      success: false,
      message: "Server error"
    });

  }
};

module.exports = {
  registerUser,
  loginUser,
  loginAdmin,
  requestPasswordReset,
  resetPassword,
  getUserProfile,
  updateUserProfile
};
