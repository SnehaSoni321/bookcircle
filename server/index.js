require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { Book, Loan, WaitlistEntry } = require('./models');
const app = express();
app.use(cors()); app.use(express.json());

const adminPasscodeHash = process.env.ADMIN_PASSCODE_HASH || '';

function verifyAdminPasscode(passcode) {
  const [algorithm, salt, hash] = adminPasscodeHash.split('$');

  if (
    typeof passcode !== 'string' ||
    algorithm !== 'scrypt' ||
    !salt ||
    !hash ||
    !/^[a-f0-9]+$/i.test(salt) ||
    !/^[a-f0-9]+$/i.test(hash) ||
    hash.length % 2 !== 0
  ) {
    return false;
  }

  try {
    const expected = Buffer.from(hash, 'hex');
    const actual = crypto.scryptSync(passcode, salt, expected.length);
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}



const adminSessions = new Map();
function requireAdmin(req,res,next){
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const expires=adminSessions.get(token);
  if(!token||!expires||expires<Date.now()){
    adminSessions.delete(token);
    return res.status(401).json({error:'Admin PIN required to access this data.'});
  }
  next();
}
const seed = [
 ['Sea of Poppies','Amitav Ghosh','Ananya Rao','Jalahalli','loaned'],
 ['The God of Small Things','Arundhati Roy','Meera Nair','Indiranagar','available'],
 ['A Fine Balance','Rohinton Mistry','Rohan Menon','Malleshwaram','available'],
 ['The Namesake','Jhumpa Lahiri','Kavya Iyer','Yelahanka','available'],
 ['The White Tiger','Aravind Adiga','Dev Shah','Koramangala','loaned'],
 ['Midnight’s Children','Salman Rushdie','Nisha Kumar','Jayanagar','available'],
 ['Poonachi','Perumal Murugan','Arjun Das','JP Nagar','available'],
 ['The Palace of Illusions','Chitra Banerjee Divakaruni','Sana Ali','Hebbal','available'],
 ['The Blue Umbrella','Ruskin Bond','Rahul S.','Vijayanagar','available'],
 ['Interpreter of Maladies','Jhumpa Lahiri','Priya M.','Whitefield','available'],
 ['Train to Pakistan','Khushwant Singh','Neel Joshi','Basavanagudi','available'],
 ['The Namesake','Jhumpa Lahiri','Isha R.','HSR Layout','loaned']
];
let memoryBooks = [], memoryLoans = [], memoryWaitlist = [];
const isMongo = () => mongoose.connection.readyState === 1;
let storageStatus = 'starting';
async function init() {
  if (isMongo() && await Book.countDocuments() === 0) {
    const books = await Book.insertMany(seed.map(([title,author,owner,location,status])=>({title,author,owner,location,status})));
    const date = new Date();
    await Loan.create([
      {book:books[0]._id,lender:'Ananya Rao',borrower:'Vikram P.',outAt:new Date(date-100*864e5),dueAt:new Date(date-72*864e5)},
      {book:books[4]._id,lender:'Dev Shah',borrower:'Ritu K.',outAt:new Date(date-12*864e5),dueAt:new Date(date+16*864e5)},
      {book:books[11]._id,lender:'Isha R.',borrower:'Manoj B.',outAt:new Date(date-40*864e5),dueAt:new Date(date-12*864e5)}
    ]);
  } else if (!isMongo() && !memoryBooks.length) {
    memoryBooks = seed.map(([title,author,owner,location,status],i)=>({_id:`demo-${i+1}`,title,author,owner,location,status,createdAt:new Date()}));
    const d=Date.now(); memoryLoans=[
      {_id:'loan-1',book:'demo-1',lender:'Ananya Rao',borrower:'Vikram P.',outAt:new Date(d-100*864e5),dueAt:new Date(d-72*864e5)},
      {_id:'loan-2',book:'demo-5',lender:'Dev Shah',borrower:'Ritu K.',outAt:new Date(d-12*864e5),dueAt:new Date(d+16*864e5)},
      {_id:'loan-3',book:'demo-12',lender:'Isha R.',borrower:'Manoj B.',outAt:new Date(d-40*864e5),dueAt:new Date(d-12*864e5)}
    ];
  }
}
const listBooks = async () => isMongo() ? Book.find().sort({createdAt:-1}).lean() : memoryBooks;
const listLoans = async () => isMongo() ? Loan.find({returnedAt:null}).populate('book').sort({dueAt:1}).lean() : memoryLoans.map(l=>({...l,book:memoryBooks.find(b=>b._id===l.book)})).filter(l=>!l.returnedAt);
app.get('/api/health',(_,res)=>res.json({ok:true,storage:storageStatus}));
app.use('/api',(req,res,next)=>{
  if(storageStatus==='starting')return res.status(503).json({error:'Storage is starting. Retry shortly.'});
  if(storageStatus==='error')return res.status(503).json({error:'Storage failed to start.'});
  next();
});
app.post('/api/admin/session',(req,res)=>{

   if (!verifyAdminPasscode(req.body.passcode))
    
    
    return res.status(401).json({error:'Admin PIN did not match.'});
  const token=crypto.randomBytes(32).toString('hex');
  adminSessions.set(token,Date.now()+8*60*60*1000);
  res.json({token,expiresIn:8*60*60});
});
app.get('/api/admin/session',requireAdmin,(_,res)=>res.json({ok:true}));
app.delete('/api/admin/session',requireAdmin,(req,res)=>{
  adminSessions.delete((req.headers.authorization||'').replace(/^Bearer\s+/i,''));
  res.json({ok:true});
});
app.get('/api/books',async(req,res)=>{try{const q=(req.query.q||'').toLowerCase();let b=await listBooks(); if(q)b=b.filter(x=>[x.title,x.author,x.owner,x.location].join(' ').toLowerCase().includes(q));res.json(b)}catch(e){res.status(500).json({error:e.message})}});
app.get('/api/loans',requireAdmin,async(_,res)=>{try{const l=await listLoans();res.json(l.map(x=>({...x,overdue:new Date(x.dueAt)<new Date()})))}catch(e){res.status(500).json({error:e.message})}});
app.get('/api/waitlist',requireAdmin,async(_,res)=>{try{if(isMongo()){const entries=await WaitlistEntry.find().populate('book','title owner').sort({joinedAt:1}).lean();res.json(entries)}else{res.json(memoryWaitlist.slice().sort((a,b)=>new Date(a.joinedAt)-new Date(b.joinedAt)).map(entry=>({...entry,book:memoryBooks.find(book=>book._id===entry.book)})).filter(entry=>entry.book))}}catch(e){res.status(500).json({error:e.message})}});
app.post('/api/waitlist',async(req,res)=>{try{const {bookId,memberName}=req.body;if(!bookId||!memberName?.trim())return res.status(400).json({error:'Book and your name are required.'});const name=memberName.trim();const normalizedName=name.toLocaleLowerCase();let book,existing,position;if(isMongo()){if(!mongoose.Types.ObjectId.isValid(bookId))return res.status(404).json({error:'Book not found.'});book=await Book.findById(bookId);if(!book)return res.status(404).json({error:'Book not found.'});if(book.status==='available')return res.status(409).json({error:'This book is available now. Please borrow it from the shelf.'});existing=await WaitlistEntry.findOne({book:book._id,normalizedName}).sort({joinedAt:1});if(existing){position=await WaitlistEntry.countDocuments({book:book._id,joinedAt:{$lte:existing.joinedAt}});return res.json({ok:true,alreadyJoined:true,position})}const entry=await WaitlistEntry.create({book:book._id,memberName:name,normalizedName});position=await WaitlistEntry.countDocuments({book:book._id,joinedAt:{$lte:entry.joinedAt}})}else{book=memoryBooks.find(item=>item._id===bookId);if(!book)return res.status(404).json({error:'Book not found.'});if(book.status==='available')return res.status(409).json({error:'This book is available now. Please borrow it from the shelf.'});existing=memoryWaitlist.find(entry=>entry.book===bookId&&entry.normalizedName===normalizedName);if(existing){position=memoryWaitlist.filter(entry=>entry.book===bookId&&new Date(entry.joinedAt)<=new Date(existing.joinedAt)).length;return res.json({ok:true,alreadyJoined:true,position})}const entry={_id:crypto.randomUUID(),book:bookId,memberName:name,normalizedName,joinedAt:new Date()};memoryWaitlist.push(entry);position=memoryWaitlist.filter(item=>item.book===bookId).length}res.status(201).json({ok:true,position})}catch(e){if(e.code===11000)return res.status(409).json({error:'You are already on this book’s waitlist.'});res.status(500).json({error:e.message})}});
app.delete('/api/waitlist/:id',requireAdmin,async(req,res)=>{try{if(isMongo()){if(!mongoose.Types.ObjectId.isValid(req.params.id))return res.status(404).json({error:'Waitlist entry not found.'});const entry=await WaitlistEntry.findByIdAndDelete(req.params.id);if(!entry)return res.status(404).json({error:'Waitlist entry not found.'})}else{const index=memoryWaitlist.findIndex(entry=>entry._id===req.params.id);if(index<0)return res.status(404).json({error:'Waitlist entry not found.'});memoryWaitlist.splice(index,1)}res.json({ok:true})}catch(e){res.status(500).json({error:e.message})}});
app.post('/api/books',async(req,res)=>{try{const {title,author='',owner,location}=req.body;if(!title?.trim()||!owner?.trim()||!location?.trim())return res.status(400).json({error:'Title, your name and location are required.'});const book=isMongo()?await Book.create({title,author,owner,location}):{_id:`book-${Date.now()}`,title:title.trim(),author:author.trim(),owner:owner.trim(),location:location.trim(),status:'available',createdAt:new Date()};if(!isMongo())memoryBooks.unshift(book);res.status(201).json(book)}catch(e){res.status(500).json({error:e.message})}});
app.post('/api/loans',async(req,res)=>{try{const {bookId,borrower,dueAt}=req.body;if(!borrower?.trim()||!dueAt)return res.status(400).json({error:'Borrower name and due date are required.'});let book;if(isMongo()){book=await Book.findById(bookId);if(!book||book.status!=='available')return res.status(409).json({error:'This book is no longer available.'});book.status='loaned';await book.save();await Loan.create({book:book._id,lender:book.owner,borrower:borrower.trim(),dueAt:new Date(dueAt)})}else{book=memoryBooks.find(x=>x._id===bookId);if(!book||book.status!=='available')return res.status(409).json({error:'This book is no longer available.'});book.status='loaned';memoryLoans.push({_id:`loan-${Date.now()}`,book:bookId,lender:book.owner,borrower:borrower.trim(),outAt:new Date(),dueAt:new Date(dueAt)})}res.status(201).json({ok:true})}catch(e){res.status(500).json({error:e.message})}});
app.post('/api/loans/:id/return',requireAdmin,async(req,res)=>{try{if(isMongo()){const l=await Loan.findById(req.params.id);if(!l)return res.status(404).json({error:'Loan not found.'});l.returnedAt=new Date();await l.save();await Book.findByIdAndUpdate(l.book,{status:'available'})}else{const l=memoryLoans.find(x=>x._id===req.params.id);if(!l)return res.status(404).json({error:'Loan not found.'});l.returnedAt=new Date();const b=memoryBooks.find(x=>x._id===l.book);if(b)b.status='available'}res.json({ok:true})}catch(e){res.status(500).json({error:e.message})}});
const port=process.env.PORT||4000;
app.listen(port,()=>console.log(`BookCircle API: http://localhost:${port}`));

async function startStorage(){
  try{
    if(process.env.MONGODB_URI){
      await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:4000});
      await init();
      storageStatus='mongodb';
      console.log('MongoDB connected');
    }else{
      await init();
      storageStatus='memory';
    }
  }catch(e){
    console.warn('MongoDB unavailable; using temporary in-memory data:',e.message);
    await mongoose.disconnect().catch(()=>{});
    await init();
    storageStatus='memory';
  }
}

startStorage().catch(e=>{
  storageStatus='error';
  console.error('BookCircle storage failed to start:',e);
});
