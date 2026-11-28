const express = require('express');
const app = express();
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();

const userService = require("./user-service.js");

const passport = require("passport");
const passportJWT = require("passport-jwt");
const jwt = require("jsonwebtoken");

const ExtractJwt = passportJWT.ExtractJwt;
const Strategy = passportJWT.Strategy;

const HTTP_PORT = process.env.PORT || 8080;

// JWT authentication configuration
const jwtOptions = {
    jwtFromRequest: ExtractJwt.fromAuthHeaderWithScheme("JWT"),
    secretOrKey: process.env.JWT_SECRET
};

const jwtStrategy = new Strategy(jwtOptions, (jwt_payload, next) => {
    next(null, jwt_payload);
});

passport.use(jwtStrategy);

// Middleware
app.use(express.json());
app.use(cors());
app.use(passport.initialize());

// Register a new user
app.post("/api/user/register", (req, res) => {
    userService.registerUser(req.body)
        .then((msg) => {
            res.json({ "message": msg });
        })
        .catch((msg) => {
            res.status(422).json({ "message": msg });
        });
});

// Log in an existing user
app.post("/api/user/login", (req, res) => {
    userService.checkUser(req.body)
        .then((user) => {
            const payload = {
                _id: user._id,
                userName: user.userName
            };

            const token = jwt.sign(payload, process.env.JWT_SECRET);

            res.json({
                "message": "login successful",
                "token": token
            });
        })
        .catch((msg) => {
            res.status(422).json({ "message": msg });
        });
});

// Get the logged-in user's favourites
app.get("/api/user/favourites",
    passport.authenticate("jwt", { session: false }),
    (req, res) => {
        userService.getFavourites(req.user._id)
            .then(data => {
                res.json(data);
            })
            .catch(msg => {
                res.status(422).json({ error: msg });
            });
    }
);

// Add a favourite
app.put("/api/user/favourites/:id",
    passport.authenticate("jwt", { session: false }),
    (req, res) => {
        userService.addFavourite(req.user._id, req.params.id)
            .then(data => {
                res.json(data);
            })
            .catch(msg => {
                res.status(422).json({ error: msg });
            });
    }
);

// Remove a favourite
app.delete("/api/user/favourites/:id",
    passport.authenticate("jwt", { session: false }),
    (req, res) => {
        userService.removeFavourite(req.user._id, req.params.id)
            .then(data => {
                res.json(data);
            })
            .catch(msg => {
                res.status(422).json({ error: msg });
            });
    }
);

// Connect to MongoDB before handling requests
let dbReady = userService.connect();

// Vercel serverless function export
app.use(async (req, res, next) => {
    try {
        await dbReady;
        next();
    } catch (err) {
        console.error("Unable to connect to MongoDB:", err);
        res.status(500).json({ error: "Database connection failed" });
    }
});

module.exports = app;

// Local development
if (require.main === module) {
    dbReady.then(() => {
        app.listen(HTTP_PORT, () => {
            console.log("API listening on: " + HTTP_PORT);
        });
    }).catch((err) => {
        console.log("unable to start the server: " + err);
        process.exit(1);
    });
}
