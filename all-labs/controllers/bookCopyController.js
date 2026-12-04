const Joi = require('joi');
const bookCopyModel = require('../models/bookCopyModel');

const SMALLMONEY_MAX = 214748.3647;

const copySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).required()
});

const addCopySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).max(255).required(),
  rentalRate: Joi.number().min(2.5).max(SMALLMONEY_MAX).required()
});

const bookModel = require('../models/bookModel');

function parseKey(req, res) {
  const isbn = String(req.params.isbn).toUpperCase();
  const copyNo = Number(req.params.copyNo);

  if (!/^\d{9}[\dX]$/.test(isbn)) {
    res.status(400).json({ error: 'ISBN must be 10 characters (9 digits followed by a digit or X)' });
    return null;
  }
  if (!Number.isInteger(copyNo) || copyNo < 0 || copyNo > 255) {
    res.status(400).json({ error: 'copyNo must be an integer between 0 and 255' });
    return null;
  }
  return { isbn, copyNo };
}

async function getCopy(req, res) {
  const key = parseKey(req, res);
  if (!key) return;

  try {
    const copy = await bookCopyModel.getCopy(key.isbn, key.copyNo);
    if (!copy) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(copy);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
}

async function updateRate(req, res) {
  const key = parseKey(req, res);
  if (!key) return;

  const rentalRate = req.body ? req.body.rentalRate : undefined;
  if (
    typeof rentalRate !== 'number' ||
    !Number.isFinite(rentalRate) ||
    rentalRate < 0 ||
    rentalRate > SMALLMONEY_MAX
  ) {
    return res.status(400).json({ error: 'rentalRate must be a non-negative number' });
  }

  try {
    const copy = await bookCopyModel.updateRate(key.isbn, key.copyNo, rentalRate);
    if (!copy) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(copy);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
}

async function deleteCopy(req, res) {
  const key = parseKey(req, res);
  if (!key) return;

  try {
    const rows = await bookCopyModel.deleteCopy(key.isbn, key.copyNo);
    if (rows === 0) return res.status(404).json({ error: 'Not found' });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    if (err.number === 547) {
      return res.status(409).json({ error: 'Copy is referenced by other records and cannot be deleted' });
    }
    res.status(500).json({ error: 'Database error' });
  }
}

async function rentCopy(req, res) {
  const { error, value } = copySchema.validate(req.params);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const available = await bookCopyModel.checkAvailable(value.isbn, value.copyNo);
    if (available === null) return res.status(404).json({ error: 'Not found' });
    if (available === false) return res.status(409).json({ error: 'Copy is already rented' });
    await bookCopyModel.markRented(value.isbn, value.copyNo);
    res.status(200).json({ ISBN: value.isbn, copyNo: value.copyNo, Status: 'M' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function returnCopy(req, res) {
  const { error, value } = copySchema.validate(req.params);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const available = await bookCopyModel.checkAvailable(value.isbn, value.copyNo);
    if (available === null) return res.status(404).json({ error: 'Not found' });
    if (available === true) return res.status(409).json({ error: 'Copy is not rented' });
    await bookCopyModel.markReturned(value.isbn, value.copyNo);
    res.status(200).json({ ISBN: value.isbn, copyNo: value.copyNo, Status: 'D' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
}

async function createCopy(req, res) {
  const body = req.body || {};            
  const { error, value } = addCopySchema.validate({
    isbn: req.params.isbn,                
    copyNo: body.copyNo,                 
    rentalRate: body.rentalRate,         
  });
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const book = await bookModel.getBookByIsbn(value.isbn);
    if (book === null) return res.status(404).json({ error: 'Not found' });

    const existing = await bookCopyModel.getCopy(value.isbn, value.copyNo);
    if (existing !== null) return res.status(409).json({ error: 'Copy already exists' });
    
    const copy = await bookCopyModel.addCopy(value.isbn, value.copyNo, value.rentalRate);
    res.status(201).json(copy);  
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }   
}

module.exports = { getCopy, updateRate, deleteCopy, rentCopy, returnCopy, createCopy };
