const express = require('express');
const Post = require('../models/Post');
const { auth, isOwnerOrAdmin } = require('../middleware/auth');

const router = express.Router();

// GET — Все посты (доступно всем)
router.get('/', async (req, res) => {
    try {
        const posts = await Post.find()
            .populate('author', 'username email role')
            .sort({ createdAt: -1 });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// POST — Создать пост (только авторизованный)
router.post('/', auth, async (req, res) => {
    try {
        const { title, content } = req.body;

        const post = new Post({
            title,
            content,
            author: req.user.id
        });

        await post.save();
        await post.populate('author', 'username email role');

        res.status(201).json(post);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка при создании поста' });
    }
});

// PUT — Обновить пост (владелец или ADMIN)
router.put('/:id', auth, isOwnerOrAdmin, async (req, res) => {
    try {
        const { title, content } = req.body;
        const post = req.post;

        if (title) post.title = title;
        if (content) post.content = content;

        await post.save();
        await post.populate('author', 'username email role');

        res.json(post);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка при обновлении поста' });
    }
});

// DELETE — Удалить пост (владелец или ADMIN)
router.delete('/:id', auth, isOwnerOrAdmin, async (req, res) => {
    try {
        await req.post.deleteOne();
        res.json({ message: 'Пост успешно удалён' });
    } catch (err) {
        res.status(500).json({ message: 'Ошибка при удалении поста' });
    }
});

module.exports = router;