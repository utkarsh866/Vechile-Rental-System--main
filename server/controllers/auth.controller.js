import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
dotenv.config();
import { errorHandler } from "../utils/error.js";
import User from "../models/user.model.js";

export const signup = async (req, res, next) => {
  const { username, email, password, isAdmin, adminCode } = req.body;

  if (
    !username ||
    !email ||
    !password ||
    username === '' ||
    email === '' ||
    password === ''
  ) {
    return next(errorHandler(400, 'All fields are required'));
  }

  let verifiedAdmin = false;
  if (isAdmin === true) {
    const expectedCode = process.env.ADMIN_SIGNUP_CODE;
    if (!expectedCode || adminCode !== expectedCode) {
      return next(errorHandler(403, 'Invalid admin registration code'));
    }
    verifiedAdmin = true;
  }

  const hashedPassword = bcryptjs.hashSync(password, 10);
  const newUser = new User({
    username,
    email,
    password: hashedPassword,
    isAdmin: verifiedAdmin,
  });

  try {
    await newUser.save();
    res.json("signup successful");
  } catch (error) {
    next(error);
  }
};

export const signin = async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password || email === '' || password === '') {
    return next(errorHandler(400, 'All fields are required'));
  }

  try {
    const validUser = await User.findOne({ email });
    if (!validUser) {
      return next(errorHandler(404, 'User not found'));
    }
    const validPassword = bcryptjs.compareSync(password, validUser.password);
    if (!validPassword) {
      return next(errorHandler(400, 'Invalid password'));
    }
    const token = jwt.sign(
      { id: validUser._id, isAdmin: validUser.isAdmin },
      process.env.JWT_SECRET
    );

    const { password: pass, ...rest } = validUser._doc;

    const userData = {
      ...rest,
      isAdmin: validUser.isAdmin || false,
      token,
    };

    res
      .status(200)
      .cookie('access_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
      .json(userData);
  } catch (error) {
    next(error);
  }
};

export const google = async (req, res, next) => {
  const { email, name, googlePhotoUrl } = req.body;

  if (!email) {
    return next(errorHandler(400, 'Google account email is required'));
  }

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      const token = jwt.sign(
        { id: existingUser._id, isAdmin: existingUser.isAdmin },
        process.env.JWT_SECRET
      );
      const { password, ...rest } = existingUser._doc;
      return res
        .status(200)
        .cookie('access_token', token, {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
        })
        .json({
          ...rest,
          isAdmin: existingUser.isAdmin || false,
          token,
        });
    }

    const generatedPassword =
      Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
    const hashedPassword = bcryptjs.hashSync(generatedPassword, 10);

    const baseName = (name || email.split('@')[0] || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const uniqueSuffix = Math.floor(1000 + Math.random() * 9000);
    const newUser = new User({
      username: `${baseName || 'user'}${uniqueSuffix}`,
      email,
      password: hashedPassword,
      profilePicture: googlePhotoUrl || undefined,
      isAdmin: false,
    });

    await newUser.save();

    const token = jwt.sign(
      { id: newUser._id, isAdmin: newUser.isAdmin },
      process.env.JWT_SECRET
    );
    const { password, ...rest } = newUser._doc;
    res
      .status(200)
      .cookie('access_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
      .json({
        ...rest,
        isAdmin: newUser.isAdmin || false,
        token,
      });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  const { email } = req.body;

  if (!email || email.trim() === '') {
    return next(errorHandler(400, 'Email address is required'));
  }

  try {
    const validUser = await User.findOne({ email: email.trim() });
    if (!validUser) {
      return next(errorHandler(404, 'No account found with this email'));
    }

    const resetToken = jwt.sign(
      { id: validUser._id, purpose: 'password-reset' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.status(200).json({
      success: true,
      message: 'Account verified. You can now set a new password.',
      resetToken,
      email: validUser.email,
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  const { resetToken, newPassword } = req.body;

  if (!resetToken || !newPassword || newPassword.length < 6) {
    return next(
      errorHandler(400, 'Valid reset token and a new password (min 6 characters) are required')
    );
  }

  try {
    const decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    if (decoded.purpose !== 'password-reset' || !decoded.id) {
      return next(errorHandler(400, 'Invalid password reset token'));
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(errorHandler(404, 'User not found'));
    }

    user.password = bcryptjs.hashSync(newPassword, 10);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful! Redirecting to Sign In...',
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return next(errorHandler(400, 'Reset session expired or invalid. Please verify your email again.'));
    }
    next(error);
  }
};
