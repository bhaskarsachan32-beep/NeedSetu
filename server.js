const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");
require("dotenv").config?.();

const app = express();
const db = new Database("needsetu.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 phone TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer',
 created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS bookings(
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, customer_name TEXT NOT NULL,
 phone TEXT NOT NULL, email TEXT, service TEXT NOT NULL, description TEXT,
 address TEXT NOT NULL, city TEXT NOT NULL, preferred_date TEXT, payment_method TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'New', created_at TEXT DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS provider_requests(
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL,
 email TEXT, service TEXT NOT NULL, city TEXT NOT NULL, experience TEXT,
 status TEXT DEFAULT 'Pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
const PORT = process.env.PORT || 3000;
const SECRET = process.env.SESSION_SECRET || "development-only-change-this-secret";
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "30kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
 secret: SECRET, resave: false, saveUninitialized: false,
 store: new SQLiteStore({ db: "sessions.sqlite", dir: "./" }),
 cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 1000*60*60*8 }
}));
app.use("/api", rateLimit({ windowMs: 15*60*1000, limit: 120 }));
app.use(express.static(path.join(__dirname, "public")));

const services = ["Solar Services","Electrical Services","AC & Fridge","Home Services","Products","Second-hand Bike / Car Buy & Sell"];
const clean = (v, n=500) => String(v ?? "").trim().slice(0,n);
const userView = u => ({id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role});
function auth(req,res,next){ if(!req.session.user) return res.status(401).json({error:"Please sign in first."}); next(); }
function admin(req,res,next){ if(!req.session.user || req.session.user.role!=="admin") return res.status(403).json({error:"Admin access required."}); next(); }

const adminEmail = (process.env.ADMIN_EMAIL || "sachana703@gmail.com").toLowerCase();
const adminPass = process.env.ADMIN_PASSWORD || "ChangeThisAdminPassword123!";
if(!db.prepare("SELECT id FROM users WHERE email=?").get(adminEmail)){
 db.prepare("INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)")
 .run("NeedSetu Admin",adminEmail,"6392692839",bcrypt.hashSync(adminPass,12),"admin");
}

app.get("/api/config",(req,res)=>res.json({services, business:{name:"NeedSetu",phone:"6392692839",email:"sachana703@gmail.com",coverage:"Uttar Pradesh"}}));
app.get("/api/me",(req,res)=>res.json({user:req.session.user || null}));
app.post("/api/register", async (req,res)=>{
 const name=clean(req.body.name,90), email=clean(req.body.email,140).toLowerCase(), phone=clean(req.body.phone,20), password=String(req.body.password||"");
 if(!name||!email||!phone||password.length<8) return res.status(400).json({error:"Enter all details. Password must be at least 8 characters."});
 try{
  const hash=await bcrypt.hash(password,12);
  const info=db.prepare("INSERT INTO users(name,email,phone,password_hash) VALUES(?,?,?,?)").run(name,email,phone,hash);
  const u=db.prepare("SELECT * FROM users WHERE id=?").get(info.lastInsertRowid);
  req.session.user=userView(u); res.json({user:req.session.user});
 }catch(e){res.status(409).json({error:"This email may already be registered."});}
});
app.post("/api/login",async(req,res)=>{
 const email=clean(req.body.email,140).toLowerCase(), password=String(req.body.password||"");
 const u=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if(!u || !(await bcrypt.compare(password,u.password_hash))) return res.status(401).json({error:"Incorrect email or password."});
 req.session.user=userView(u); res.json({user:req.session.user});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));

app.post("/api/bookings",(req,res)=>{
 const b=req.body;
 const customer_name=clean(b.customer_name,90), phone=clean(b.phone,20), email=clean(b.email,140),
 service=clean(b.service,100), description=clean(b.description,1200), address=clean(b.address,500),
 city=clean(b.city,100), preferred_date=clean(b.preferred_date,20), payment_method=clean(b.payment_method,20);
 if(!customer_name||!phone||!service||!address||!city||!["Online","Cash"].includes(payment_method))
  return res.status(400).json({error:"Please complete all required booking fields."});
 if(!services.includes(service)) return res.status(400).json({error:"Please choose a listed service."});
 const info=db.prepare(`INSERT INTO bookings(user_id,customer_name,phone,email,service,description,address,city,preferred_date,payment_method)
 VALUES(?,?,?,?,?,?,?,?,?,?)`).run(req.session.user?.id||null,customer_name,phone,email,service,description,address,city,preferred_date,payment_method);
 res.json({ok:true,bookingId:info.lastInsertRowid,message:"Your request has been received. NeedSetu will contact you to confirm availability and price."});
});
app.get("/api/bookings/mine",auth,(req,res)=>{
 res.json(db.prepare("SELECT id,service,city,preferred_date,payment_method,status,created_at FROM bookings WHERE user_id=? ORDER BY id DESC").all(req.session.user.id));
});
app.get("/api/track/:id",(req,res)=>{
 const id=Number(req.params.id), phone=clean(req.query.phone,20);
 const b=db.prepare("SELECT id,service,city,preferred_date,status,created_at FROM bookings WHERE id=? AND phone=?").get(id,phone);
 if(!b) return res.status(404).json({error:"No matching booking found. Check the booking ID and phone number."});
 res.json(b);
});
app.post("/api/providers",(req,res)=>{
 const b=req.body, name=clean(b.name,90),phone=clean(b.phone,20),email=clean(b.email,140),service=clean(b.service,100),city=clean(b.city,100),experience=clean(b.experience,500);
 if(!name||!phone||!service||!city) return res.status(400).json({error:"Please complete the required fields."});
 db.prepare("INSERT INTO provider_requests(name,phone,email,service,city,experience) VALUES(?,?,?,?,?,?)").run(name,phone,email,service,city,experience);
 res.json({ok:true,message:"Your partner application has been submitted for review."});
});
app.get("/api/admin/bookings",admin,(req,res)=>res.json(db.prepare("SELECT * FROM bookings ORDER BY id DESC").all()));
app.patch("/api/admin/bookings/:id",admin,(req,res)=>{
 const status=clean(req.body.status,30);
 if(!["New","Contacted","Confirmed","In Progress","Completed","Cancelled"].includes(status)) return res.status(400).json({error:"Invalid status."});
 const result=db.prepare("UPDATE bookings SET status=? WHERE id=?").run(status,Number(req.params.id));
 res.json({ok:result.changes>0});
});
app.get("/api/admin/providers",admin,(req,res)=>res.json(db.prepare("SELECT * FROM provider_requests ORDER BY id DESC").all()));
app.patch("/api/admin/providers/:id",admin,(req,res)=>{
 const status=clean(req.body.status,20);
 if(!["Pending","Approved","Rejected"].includes(status)) return res.status(400).json({error:"Invalid status."});
 const result=db.prepare("UPDATE provider_requests SET status=? WHERE id=?").run(status,Number(req.params.id));
 res.json({ok:result.changes>0});
});
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,()=>console.log(`NeedSetu running at http://localhost:${PORT}`));
