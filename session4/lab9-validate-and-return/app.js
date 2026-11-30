const express = require('express');
const sql = require('mssql');
const Joi = require('joi');

const app = express();
app.use(express.json());

const path = require('path');

require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const dbConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

const copySchema = Joi.object({
  isbn: Joi.string().length(10).required(),
  copyNo: Joi.number().integer().min(1).required()
});

async function checkAvailable(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);
  const result = await connection.request()
    .input('isbn', sql.Char(10), isbn)
    .input('copyNo', sql.TinyInt, copyNo)
    .query('SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo');
  if (result.recordset.length === 0) return null;
  return result.recordset[0].Status === 'D';
}

async function markRented(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);
  await connection.request()
    .input('isbn', sql.Char(10), isbn)
    .input('copyNo', sql.TinyInt, copyNo)
    .query("UPDATE BookCopy SET Status = 'M' WHERE ISBN = @isbn AND CopyNo = @copyNo");
}

async function markReturned(isbn, copyNo) {
  const connection = await sql.connect(dbConfig);
  await connection.request()
    .input('isbn', sql.Char(10), isbn)
    .input('copyNo', sql.TinyInt, copyNo)
    .query("UPDATE BookCopy SET Status = 'D' WHERE ISBN = @isbn AND CopyNo = @copyNo");
}

app.put('/books/:isbn/copies/:copyNo/rent', async (req, res) => {
  const { error, value } = copySchema.validate(req.params);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const available = await checkAvailable(value.isbn, value.copyNo);
    if (available === null) return res.status(404).json({ error: 'Not found' });
    if (available === false) return res.status(409).json({ error: 'Copy is already rented' });
    await markRented(value.isbn, value.copyNo);
    res.status(200).json({ ISBN: value.isbn, copyNo: value.copyNo, Status: 'M' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/books/:isbn/copies/:copyNo/return', async (req, res) => {
  const { error, value } = copySchema.validate(req.params);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const available = await checkAvailable(value.isbn, value.copyNo);
    if (available === null) return res.status(404).json({ error: 'Not found' });
    if (available === true) return res.status(409).json({ error: 'Copy is not rented' });
    await markReturned(value.isbn, value.copyNo);
    res.status(200).json({ ISBN: value.isbn, copyNo: value.copyNo, Status: 'D' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.listen(3000, () => {
  console.log('Listening on port 3000');
});