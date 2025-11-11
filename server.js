import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import session from "express-session"; // ✅ Add this
import sequelize from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "./models/User.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());

// ✅ Session middleware (required for Passport login sessions)
app.use(
  session({
    secret: process.env.SESSION_SECRET || "supersecretkey",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }, // set to true only if using HTTPS
  })
);

// ✅ Initialize Passport and enable sessions
app.use(passport.initialize());
app.use(passport.session());

// ✅ Passport Google OAuth setup
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "http://localhost:5000/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findOne({ where: { googleId: profile.id } });
        if (!user) {
          user = await User.create({
            googleId: profile.id,
            name: profile.displayName,
            email: profile.emails[0].value,
          });
        }
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

// ✅ Serialize and deserialize user for sessions
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findByPk(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// ✅ Default route
app.get("/", (req, res) => {
  res.send("✅ Server is running and ready!");
});

// ✅ Google OAuth routes
app.get("/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

app.get(
  "/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/login" }),
  (req, res) => {
    res.send("🎉 Google login successful!");
  }
);

// ✅ Regular auth routes
app.use("/api/auth", authRoutes);

// ✅ Database connection
sequelize.sync().then(() => {
  console.log("Database connected!");
  app.listen(process.env.PORT, () => console.log(`Server running on port ${process.env.PORT}`));
});
