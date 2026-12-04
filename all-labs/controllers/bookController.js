const bookModel = require('../models/bookModel');

async function getAllBooks(req, res) {
  const { title } = req.query;
  try {
    const books = await bookModel.getAllBooks(title);
    res.status(200).json(books);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function getBookByIsbn(req, res) {
  try {
    const book = await bookModel.getBookByIsbn(req.params.isbn);
    if (!book) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(book);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
}

async function createBook(req, res) {
  const { isbn, title, yearPublish, publisherId, bookCat, authorId } = req.body;
  if (!isbn || !title || !publisherId || !authorId) {
    return res.status(400).json({ error: 'isbn, title, publisherId and authorId are required' });
  }

  try {
    const book = await bookModel.createBook({ isbn, title, yearPublish, publisherId, bookCat, authorId });
    res.status(201).json(book);
  } catch (err) {
    if (err.number === 2627 || err.number === 2601)
      return res.status(409).json({ error: 'Book with this ISBN already exists' });
    if (err.number === 547)
      return res.status(400).json({ error: 'Invalid publisherId or authorId' });
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
}

module.exports = { getAllBooks, getBookByIsbn, createBook };
