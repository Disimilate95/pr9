const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const { auth, roleCheck } = require('../middleware/auth');

const router = express.Router();

// Настройка Nodemailer (Gmail)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Генерация OTP
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// ====================== SEND OTP ======================
router.post('/send-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email обязателен' });

        let user = await User.findOne({ email });

        if (!user) {
            // Если пользователя нет — создаём черновик
            user = new User({
                email,
                username: email.split('@')[0], // временный username
                password: await bcrypt.hash(Math.random().toString(36), 10), // временный пароль
                isVerified: false
            });
        }

        const otp = generateOTP();
        user.otp = otp;
        user.otpExpires = Date.now() + 10 * 60 * 1000; // 10 минут

        await user.save();

        // Отправка письма
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Ваш код подтверждения',
            html: `
                <h2>Ваш код подтверждения: <strong>${otp}</strong></h2>
                <p>Код действителен 10 минут.</p>
            `
        });

        res.json({ message: 'Код отправлен на email' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// ====================== VERIFY OTP ======================
router.post('/verify-otp', async (req, res) => {
    try {
        const { email, otp, username, password } = req.body;

        if (!email || !otp) {
            return res.status(400).json({ message: 'Email и OTP обязательны' });
        }

        const user = await User.findOne({ email });
        if (!user) return res.status(404).json({ message: 'Пользователь не найден' });

        // Проверка OTP
        if (!user.otp || user.otp !== otp || user.otpExpires < Date.now()) {
            return res.status(400).json({ message: 'Неверный или истёкший код' });
        }

        // Если пришли username и password — обновляем
        if (username) user.username = username;
        if (password) {
            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(password, salt);
        }

        user.isVerified = true;
        user.otp = null;
        user.otpExpires = null;

        await user.save();

        // Генерация JWT
        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Аккаунт успешно подтверждён',
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                isVerified: user.isVerified
            }
        });
    } catch (err) {
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

module.exports = router;