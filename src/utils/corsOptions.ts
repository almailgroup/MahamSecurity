const allowedOrigins = [
  "http://localhost:1111",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "https://security-saas.elaunchinfotech.in",
  "https://41c0-27-56-152-236.ngrok-free.app"
];

const corsOptions = {
  origin: (origin: any, callback: Function) => {
    if (allowedOrigins.indexOf(origin) !== -1 || !origin) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  credentials: true,
  optionsSuccessStatus: 200,
};

export default corsOptions;
