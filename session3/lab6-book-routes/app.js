const express = require('express');
const sql = require('mssql');

require('dotenv').config({
    path: '../../.env'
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

const app = express();
app.use(express.json());

const poolPromise = new sql.ConnectionPool(dbConfig).connect();

app.get('/books', async (req, res) => {
  const { title } = req.query;
  let connection;
  try {
    connection = await sql.connect(dbConfig);
    const request = connection.request();
    let query = 'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book';
    if (title) {
      query += " WHERE Title LIKE '%' + @title + '%'";
      request.input('title', sql.VarChar(200), title);
    }
    const result = await request.query(query);
    res.status(200).json(result.recordset);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    if (connection) await connection.close();
  }
});

app.get('/books/:isbn', async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('isbn', sql.Char(10), req.params.isbn)
      .query('SELECT ISBN, Title, YearPublish FROM Book WHERE ISBN = @isbn');
    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.status(200).json(result.recordset[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.post('/books', async (req, res) => {
  const { isbn, title, yearPublish, publisherId, bookCat, authorId } = req.body;
  if (!isbn || !title || !publisherId || !authorId) {
    return res.status(400).json({ error: 'isbn, title, publisherId and authorId are required' });
  }

  let transaction;
  try {
    const pool = await poolPromise;
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const bookResult = await transaction.request()
      .input('isbn', sql.Char(10), isbn)
      .input('title', sql.VarChar(200), title)
      .input('yearPublish', sql.Char(4), yearPublish)
      .input('publisherId', sql.SmallInt, publisherId)
      .input('bookCat', sql.Char(2), bookCat)
      .query(
        'INSERT INTO Book (ISBN, Title, YearPublish, PublisherID, BookCat) ' +
        'OUTPUT INSERTED.* VALUES (@isbn, @title, @yearPublish, @publisherId, @bookCat)'
      );

    await transaction.request()
      .input('isbn', sql.Char(10), isbn)
      .input('authorId', sql.SmallInt, authorId)
      .query('INSERT INTO BookAuthor (ISBN, AuthorID) VALUES (@isbn, @authorId)');

    await transaction.commit();
    res.status(201).json(bookResult.recordset[0]);
  } catch (err) {
    if (transaction) { try { await transaction.rollback(); } catch (_) {} }
    if (err.number === 2627 || err.number === 2601)
      return res.status(409).json({ error: 'Book with this ISBN already exists' });
    if (err.number === 547)
      return res.status(400).json({ error: 'Invalid publisherId or authorId' });
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

poolPromise
  .then(() => {
    app.listen(3000, () => console.log('Server running at http://localhost:3000'));
  })
  .catch(err => {
    console.error('Database connection failed:', err);
    process.exit(1);
  });
