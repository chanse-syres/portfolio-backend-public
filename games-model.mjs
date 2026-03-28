// Models for the Video Game Collection

// Import dependencies.
import mongoose from 'mongoose';
import 'dotenv/config';

// Helper function to validate MongoDB ObjectId
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Connect based on the .env file parameters.
mongoose.connect(
    process.env.MONGODB_CONNECT_STRING,
    { useNewUrlParser: true, useUnifiedTopology: true
});
const db = mongoose.connection;

// Confirm that the database has connected and print a message in the console.
db.once("open", () => {
    console.log('Connected to videoGame_db successfully.');
});

// Handle connection errors
db.on("error", console.error.bind(console, "MongoDB connection error:"));


// SCHEMA: Define the collection's schema.
const gameSchema = mongoose.Schema({
    title:     { type: String, required: true },
    year:      { type: Number, required: true },
    genre:     { type: String, required: true },
    platforms: [{ type: String, required: true }]
});

// Compile the model from the schema 
// by defining the collection name "videoGames".
const games = mongoose.model('videoGames', gameSchema, 'videoGames');


// CREATE model *****************************************
const createGame = async (title, year, genre, platforms) => {
    const game = new games({ 
        title: title, 
        year: year, 
        genre: genre,
        platforms: platforms 
    });
    return game.save();
}


// RETRIEVE model *****************************************
// Retrieve all documents and return a promise.
const retrieveGames = async () => {
    const query = games.find();
    return query.exec();
}

// RETRIEVE by ID
const retrieveGameByID = async (_id) => {
    if (!isValidObjectId(_id)) {
        throw new Error('Invalid game ID format');
    }
    const query = games.findById({_id: _id});
    return query.exec();
}

// DELETE model based on _id  *****************************************
const deleteGameById = async (_id) => {
    if (!isValidObjectId(_id)) {
        throw new Error('Invalid game ID format');
    }
    const result = await games.deleteOne({_id: _id});
    return result.deletedCount;
};


// UPDATE model *****************************************************
const updateGame = async (_id, title, year, genre, platforms) => {
    if (!isValidObjectId(_id)) {
        throw new Error('Invalid game ID format');
    }
    const result = await games.replaceOne({_id: _id }, {
        title: title,
        year: year,
        genre: genre,
        platforms: platforms
    });
    return { 
        _id: _id, 
        title: title,
        year: year,
        genre: genre,
        platforms: platforms
    }
}

// EXPORT the variables for use in the controller file.
export { createGame, retrieveGames, retrieveGameByID, updateGame, deleteGameById };
