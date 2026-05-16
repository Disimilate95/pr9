const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ message: 'Нет токена, авторизация отклонена' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        res.status(401).json({ message: 'Неверный или истёкший токен' });
    }
};

// Проверка роли
const roleCheck = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Доступ запрещён. Недостаточно прав.' });
        }
        next();
    };
};

// Проверка владельца поста или админа
const isOwnerOrAdmin = async (req, res, next) => {
    try {
        const Post = require('../models/Post');
        const post = await Post.findById(req.params.id);

        if (!post) {
            return res.status(404).json({ message: 'Пост не найден' });
        }

        if (req.user.role === 'ADMIN' || post.author.toString() === req.user.id) {
            req.post = post;   // сохраняем пост для дальнейшего использования
            return next();
        }

        return res.status(403).json({ message: 'У вас нет прав для этого действия' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
};

module.exports = { auth, roleCheck, isOwnerOrAdmin };