import bodyParser from "body-parser";
import pg from "pg";
import express from "express";
import axios from "axios";
import env from "dotenv";

const app = express();
const port = 3000;
env.config();

const db = new pg.Client({
  user: process.env.PG_USER,
  host: process.env.PG_HOST,
  database: process.env.PG_DATABASE,
  password: process.env.PG_PASSWORD,
  port: process.env.PG_PORT,
}); 

db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let reviews = [];

app.get("/", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM reviews ORDER BY rating DESC");
    reviews = result.rows;
    // console.log(reviews);
    res.render("index.ejs", { allReviews: reviews });
  } catch (err) {
    console.log(err);
  }
});

app.get("/entry-form", async (req, res) => {
  res.render("create.ejs");
});

app.post("/search", async (req, res) => {
  const enteredTitle = req.body.title;
  // console.log(enteredTitle);

  // search databse for results including the input field's value
  try {
    const result = await db.query(
    "SELECT * FROM reviews WHERE title ILIKE $1", 
    [`%${enteredTitle}%`]);
    reviews = result.rows;
    console.log(result);
  } catch (err) {
    console.log(err);
  }
  res.render("search.ejs", {allReviews: reviews});
});

app.post("/add", async (req, res) => {
  // search for the book and results
  try {
    // db columns
    const title = req.body.title.trimEnd();
    const author = req.body.author.trimEnd();
    const rating = req.body.rating.trimEnd();
    const review = req.body.review.trimEnd();
    const qoute = req.body.qoute.trimEnd();
    let source = "";

    // replace spaces with + signs for the api url
    const alteredTitle = title.replaceAll(" ", "+").toLowerCase();
    const results = await axios.get(
      `https://openlibrary.org/search.json?title=${alteredTitle}&lang=eng`
    );
    const bookData = results.data.docs;
    // console.log(bookData[0]);

    // Grab the first result that pops up
    if (bookData && bookData.length > 0) {
      const firstBook = bookData[0];
      let coverId = firstBook.lending_edition_s;
      let key = "olid";

      // if olid key doesn't work, change it to ID
      if(coverId == undefined) {
        coverId = firstBook.cover_i;
        key = "ID";
      }
      console.log(coverId);
      source = `https://covers.openlibrary.org/b/${key}/${coverId}-M.jpg`;
      console.log(source);
    }

    // insert everything back into the database
    try {
      await db.query(
        "INSERT INTO reviews (title, author, rating, review, qoute, source) VALUES ($1, $2, $3, $4, $5, $6)",
        [title, author, rating, review, qoute, source]
      );
      res.redirect("/");
    } catch (err) {
      console.log(err);
    }
  } catch (err) {
    console.log(err);
  }
});

// render the edit page
app.get("/edit", async (req, res) => {
  const foundId = req.query.id;

  // select review by id and edit it
  const result = await db.query(
    "SELECT * FROM reviews WHERE review_id = ($1)",
    [foundId]
  );
  const review = result.rows[0];
  res.render("edit.ejs", { entry: review });
});

// edit the form and submit it
app.post("/edit-changes", async (req, res) => {
  // console.log(req.body);
  // values
  const id = Number(req.body.id);
  const title = req.body.title;
  const author = req.body.author;
  const review = req.body.review;
  const rating = req.body.rating;
  const qoute = req.body.qoute;
  try {
    await db.query(
      "UPDATE reviews SET title=($1), author=($2), rating=($3), review=($4), qoute=($5) WHERE review_id= ($6)",
      [title, author, rating, review, qoute, id]
    );
  } catch (err) {
    console.log(err);
  }
  res.redirect("/");
});

// delete a review entry
app.post("/delete", async (req, res) => {
  const selectedReviewId = req.body.id;
  console.log(selectedReviewId);
  try {
    await db.query("DELETE FROM reviews WHERE review_id = ($1)", [
      selectedReviewId,
    ]);
    res.redirect("/");
  } catch (err) {
    console.log(err);
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});