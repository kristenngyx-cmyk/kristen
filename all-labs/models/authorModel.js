const sql = require('mssql');
const dbConfig = require('../dbConfig');

async function getAllAuthors() {
  const pool = await sql.connect(dbConfig);
  const result = await pool.request().query('SELECT AuthorID, Name FROM Author');
  return result.recordset;
}

async function getAuthorById(id) {
  const pool = await sql.connect(dbConfig);
  const result = await pool.request()
    .input('id', sql.Int, id)
    .query('SELECT AuthorID, Name FROM Author WHERE AuthorID = @id');
  return result.recordset[0] || null;
}

async function createAuthor(id, name) {
  const pool = await sql.connect(dbConfig);
  const result = await pool.request()
    .input('id', id)
    .input('name', name)
    .query('INSERT INTO Author (AuthorID, Name) OUTPUT INSERTED.* VALUES (@id, @name)');
  return result.recordset[0];
}

async function deleteAuthor(id) {
  const pool = await sql.connect(dbConfig);
  const result = await pool.request()
    .input('id', id)
    .query('DELETE FROM Author WHERE AuthorID = @id');
  return result.rowsAffected[0];
}

module.exports = { getAllAuthors, getAuthorById, createAuthor, deleteAuthor };
