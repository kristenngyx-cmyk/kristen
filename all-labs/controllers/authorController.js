const authorModel = require('../models/authorModel');

async function getAllAuthors(req, res) {
  try {
    const authors = await authorModel.getAllAuthors();
    res.status(200).json(authors);
  } catch (err) {
    console.error('Database connection failed.', err.message);
    res.status(500).json({ error: 'Database connection failed' });
  }
}

async function getAuthorById(req, res) {
  const authorId = parseInt(req.params.id);
  if (isNaN(authorId)) {
    return res.status(400).json({ error: 'Invalid author ID' });
  }
  try {
    const author = await authorModel.getAuthorById(authorId);
    if (!author) return res.status(404).json({ error: 'Author not found' });
    res.status(200).json(author);
  } catch (err) {
    console.error('Database connection failed:', err);
    res.status(500).json({ error: 'Database connection failed' });
  }
}

async function createAuthor(req, res) {
  const { id, name } = req.body;
  try {
    const author = await authorModel.createAuthor(id, name);
    res.status(201).json(author);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function deleteAuthor(req, res) {
  const authorId = parseInt(req.params.id);
  if (isNaN(authorId)) {
    return res.status(400).json({ error: 'Invalid author id' });
  }
  try {
    const rows = await authorModel.deleteAuthor(authorId);
    if (rows === 0) return res.status(404).json({ error: 'Not found' });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
}

module.exports = { getAllAuthors, getAuthorById, createAuthor, deleteAuthor };
