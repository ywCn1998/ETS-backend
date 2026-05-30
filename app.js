var createError = require('http-errors');
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');

var usersRouter = require('./routes/users');
var syncRoutes = require('./routes/sync.ts').default;
var roomRoutes = require('./routes/rooms.ts').default;
var modelRoutes = require('./routes/models.ts').default;
var authRoutes = require('./routes/auth.ts').default;
var fileRoutes = require('./routes/files.ts').default;

var cors = require('cors');
const { authMiddleware } = require('./middlewares/auth.ts');


var app = express();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use(cors());

// ── Public routes ──────────────────────────────────────
app.use("/api/auth", authRoutes);

// ── Protected routes ───────────────────────────────────
app.use("/api/sync",   authMiddleware, syncRoutes);
app.use("/api/rooms",  authMiddleware, roomRoutes);
app.use("/api/models", authMiddleware, modelRoutes);
app.use("/api/files",  fileRoutes);

app.use('/users', usersRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// error handler
app.use(function (err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;
