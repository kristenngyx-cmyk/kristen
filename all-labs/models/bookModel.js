const sql = require('mssql');
const dbConfig = require('../dbConfig');

async function getAllBooks(title) {
  const pool = await sql.connect(dbConfig);
  const request = pool.request();
  let query = 'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book';
  if (title) {
    query += " WHERE Title LIKE '%' + @title + '%'";
    request.input('title', sql.VarChar(200), title);
  }
  const result = await request.query(query);
  return result.recordset;
}

async function getBookByIsbn(isbn) {
  const pool = await sql.connect(dbConfig);
  const result = await pool.request()
    .input('isbn', sql.Char(10), isbn)
    .query('SELECT ISBN, Title, YearPublish FROM Book WHERE ISBN = @isbn');
  return result.recordset[0] || null;
}

async function createBook({ isbn, title, yearPublish, publisherId, bookCat, authorId }) {
  const pool = await sql.connect(dbConfig);
  const transaction = new sql.Transaction(pool);
  await transaction.begin();

  try {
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
    return bookResult.recordset[0];
  } catch (err) {
    try { await transaction.rollback(); } catch (_) {}
    throw err; 
  }
}

module.exports = { getAllBooks, getBookByIsbn, createBook };
